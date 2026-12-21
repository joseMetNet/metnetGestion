import "server-only";
import { toDateString } from "@/lib/dates";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export function getDatabaseConfig() {
  return {
    server: required("DB_HOST"),
    port: Number(process.env.DB_PORT || 1433),
    database: required("DB_DATABASE"),
    user: required("DB_USERNAME"),
    password: required("DB_PASSWORD"),
    options: {
      encrypt: process.env.DB_ENCRYPT !== "false",
      trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === "true",
    },
  };
}

export function getSessionSecret(): string {
  const secret = required("SESSION_SECRET");
  if (secret.length < 32) throw new Error("SESSION_SECRET must have at least 32 characters");
  return secret;
}

export function getTimeZone(): string {
  return process.env.APP_TIME_ZONE || "UTC";
}

/** Today's date ("YYYY-MM-DD") in the business time zone. */
export function getToday(): string {
  return toDateString(new Date(), getTimeZone());
}
