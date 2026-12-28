import { serverFetch } from "~/lib/fetch-server";

export const EMAIL_PROVIDERS = ["server", "mail-server", "console"] as const;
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

/**
 * apps/server delivers over SMTP with the mail credentials, so they live only on that Worker.
 * The platform still renders every template; the server just sends the result.
 */
function serverTransport(): Transport {
  return {
    async sendMail(message) {
      const { data, error } = await serverFetch<{
        data: { rejected: string[] } | null;
      }>("/api/mail/send", { method: "POST", body: message });
      if (error) {
        const said = typeof error.message === "string" ? error.message : "";
        throw new Error(`[email:server] ${error.status ?? ""} ${said}`.trim());
      }
      return { rejected: data?.data?.rejected ?? [] };
    },
  };
}

const transports: Record<EmailProvider, () => Promise<Transport>> = {
  server: async () => serverTransport(),
  // Direct SMTP for local dev, with the same Brevo login apps/server uses in production.
  "mail-server": () =>
    smtp({
      host: process.env.SMTP_HOST || "smtp-relay.sendinblue.com",
      port: 587,
      secure: false,
      auth: {
        user: requireEnv("MAIL_EMAIL"),
        pass: requireEnv("MAIL_PASSWORD"),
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
    // Production mail goes through apps/server; local dev uses SMTP when configured, else the console.
    if (process.env.NODE_ENV === "production") return "server";
    if (process.env.MAIL_EMAIL && process.env.MAIL_PASSWORD)
      return "mail-server";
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
