export const EMAIL_PROVIDERS = [
  "mail-server",
  "smtp",
  "resend",
  "brevo",
  "console",
] as const;
export type EmailProvider = (typeof EMAIL_PROVIDERS)[number];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`[email] Missing environment variable: ${name}`);
  return value;
}

export type MailMessage = {
  from: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  to: string | string[];
  bcc?: string[];
  headers?: Record<string, string>;
};

export type Transport = {
  sendMail(message: MailMessage): Promise<{ rejected?: unknown }>;
};

// nodemailer loads only for the SMTP providers. On Workers it rides node:net/node:tls, but workerd
// refuses TLS to a bare IP, so the socket is opened by hostname instead of nodemailer's resolved
// address; nodemailer still upgrades with STARTTLS on 587 and checks the certificate.
async function smtp(options: SMTPOptions): Promise<Transport> {
  const [{ default: nodemailer }, net, tls] = await Promise.all([
    import("nodemailer"),
    import("node:net"),
    import("node:tls"),
  ]);
  const { host, port, secure } = options;
  return nodemailer.createTransport({
    ...options,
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
}
type SMTPOptions = {
  host: string;
  port: number;
  secure: boolean;
  auth?: { user: string; pass: string | undefined };
};

/** Resend's HTTP API: plain fetch, so it works on Workers. */
function resendTransport(apiKey: string): Transport {
  return {
    async sendMail(message) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: message.from,
          to: Array.isArray(message.to) ? message.to : [message.to],
          bcc: message.bcc,
          reply_to: message.replyTo,
          subject: message.subject,
          html: message.html,
          text: message.text,
          headers: message.headers,
        }),
      });
      if (!res.ok) {
        throw new Error(`[email:resend] ${res.status} ${await res.text()}`);
      }
      return { rejected: [] };
    },
  };
}

const transports: Record<EmailProvider, () => Promise<Transport>> = {
  // Same env and defaults as apps/mail-server, so its existing config works unchanged.
  "mail-server": () =>
    smtp({
      host: process.env.SMTP_HOST || "smtp-relay.brevo.com",
      port: 587,
      secure: false,
      auth: {
        user: requireEnv("MAIL_EMAIL"),
        pass: requireEnv("MAIL_PASSWORD"),
      },
    }),
  smtp: () =>
    smtp({
      host: requireEnv("SMTP_HOST"),
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      // Local catchers like Mailpit take no credentials.
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    }),
  resend: async () => resendTransport(requireEnv("RESEND_API_KEY")),
  brevo: () =>
    smtp({
      host: "smtp-relay.brevo.com",
      port: 587,
      secure: false,
      auth: {
        user: requireEnv("BREVO_SMTP_LOGIN"),
        pass: requireEnv("BREVO_SMTP_KEY"),
      },
    }),
  console: async () => ({ sendMail: async () => ({ rejected: [] }) }),
};

function isEmailProvider(value: string): value is EmailProvider {
  return (EMAIL_PROVIDERS as readonly string[]).includes(value);
}

export function resolveEmailProvider(): EmailProvider {
  const configured = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (!configured) {
    // Resend first: plain HTTPS, so it needs nothing from the Workers socket layer that SMTP does.
    if (process.env.RESEND_API_KEY) return "resend";
    if (process.env.MAIL_EMAIL && process.env.MAIL_PASSWORD)
      return "mail-server";
    if (process.env.BREVO_SMTP_LOGIN && process.env.BREVO_SMTP_KEY)
      return "brevo";
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "[email] Set RESEND_API_KEY, MAIL_EMAIL and MAIL_PASSWORD, or EMAIL_PROVIDER"
      );
    }
    return "console";
  }
  if (!isEmailProvider(configured)) {
    throw new Error(
      `[email] Unknown EMAIL_PROVIDER "${configured}". Use one of: ${EMAIL_PROVIDERS.join(", ")}`
    );
  }
  return configured;
}

let cached: { provider: EmailProvider; transport: Transport } | null = null;

export async function getTransport() {
  if (!cached) {
    const provider = resolveEmailProvider();
    cached = { provider, transport: await transports[provider]() };
  }
  return cached;
}
