import * as net from "node:net";
import * as tls from "node:tls";
import nodemailer from "nodemailer";
import { z } from "zod";

/** Optional secrets on the Worker (Brevo SMTP login, key and host); mail is off until the first two are set. */
export type MailEnv = {
  MAIL_EMAIL?: string;
  MAIL_PASSWORD?: string;
  SMTP_HOST?: string;
};

const DEFAULT_SMTP_HOST = "smtp-relay.sendinblue.com";
const SMTP_PORT = 587;

const RECIPIENTS_MAX = 50;

/** A rendered email; the platform renders templates, this Worker only delivers. */
export const mailSchema = z.object({
  to: z.union([z.email(), z.array(z.email()).min(1).max(RECIPIENTS_MAX)]),
  bcc: z.array(z.email()).max(RECIPIENTS_MAX).optional(),
  from: z.string().min(1).max(200),
  replyTo: z.string().max(200).optional(),
  subject: z.string().min(1).max(300),
  html: z.string().min(1).max(500_000),
  text: z.string().max(200_000),
  headers: z.record(z.string(), z.string()).optional(),
});
export type MailMessage = z.infer<typeof mailSchema>;

export class MailConfigError extends Error {}

type Transport = ReturnType<typeof nodemailer.createTransport>;
let cached: { key: string; transport: Transport } | null = null;

// Decision (architecture): SMTP through nodemailer only; Resend rejects free domains like nith.eu.org.
// workerd refuses TLS to a bare IP, so the socket is opened by hostname instead of nodemailer's
// resolved address; nodemailer still upgrades with STARTTLS on 587 and checks the certificate.
function transportFor(env: MailEnv): Transport {
  const user = env.MAIL_EMAIL?.trim();
  const pass = env.MAIL_PASSWORD?.trim();
  if (!user || !pass) {
    throw new MailConfigError(
      "Mail is not configured (MAIL_EMAIL, MAIL_PASSWORD)"
    );
  }
  const host = env.SMTP_HOST?.trim() || DEFAULT_SMTP_HOST;
  const port = SMTP_PORT;
  const secure = false;
  const key = `${host}:${user}`;
  if (cached?.key === key) return cached.transport;

  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: { user, pass },
    getSocket(_options, callback) {
      const socket = secure
        ? tls.connect({ host, port, servername: host })
        : net.connect({ host, port });
      socket.once(secure ? "secureConnect" : "connect", () =>
        callback(null, { connection: socket, secured: secure })
      );
      socket.once("error", (error) => callback(error));
    },
  });
  cached = { key, transport };
  return transport;
}

export async function sendMail(env: MailEnv, message: MailMessage) {
  const info = await transportFor(env).sendMail(message);
  return {
    messageId: info.messageId,
    accepted: info.accepted.map(String),
    rejected: info.rejected.map(String),
  };
}
