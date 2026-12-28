import dotenv from "dotenv";
dotenv.config({ quiet: true });

// This file contains the configuration for the server.
// It includes the server identity, port, database URL and proxy settings.

function parseProxyHops(value: string | undefined): number {
  const hops = Number.parseInt(value ?? "", 10);
  return Number.isInteger(hops) && hops >= 0 ? hops : 1;
}

export const config = {
  appName: "College Platform Server",
  // The version of the application
  appVersion: "1.0.0",
  // The identity key for the server
  SERVER_IDENTITY: (process.env.SERVER_IDENTITY as string) || "",

  // The port on which the server will run
  PORT: Number.parseInt(process.env.PORT || "8080"),

  // Postgres (Neon) connection string; the platform owns the schema and migrations.
  DATABASE_URL: process.env.DATABASE_URL || "",

  // Proxy hops in front of the server, so req.ip is the real client for rate limiting.
  TRUST_PROXY: parseProxyHops(process.env.TRUST_PROXY),

  isDev: process.env.NODE_ENV !== "production",
} as const;

if (!config.DATABASE_URL) {
  throw new Error("DATABASE_URL is required");
}

export type Config = typeof config;
