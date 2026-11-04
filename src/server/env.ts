import "server-only";
import { ConfigurationError } from "./errors";
import { applicationConnectionValue } from "./db/connection-options";
export function authConfig() {
  const secret = process.env.AUTH_SECRET;
  const origin = process.env.APP_ORIGIN;
  if (!secret || secret.trim().length < 32)
    throw new ConfigurationError(
      "AUTH_SECRET_MISSING",
      "Configure AUTH_SECRET with at least 32 random characters in .env.local and restart the server.",
    );
  if (!origin)
    throw new ConfigurationError(
      "APP_ORIGIN_MISSING",
      "Configure APP_ORIGIN in .env.local to match the browser origin exactly and restart the server.",
    );
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    throw new ConfigurationError(
      "APP_ORIGIN_INVALID",
      "APP_ORIGIN must be a valid HTTP or HTTPS origin with no path or trailing slash.",
    );
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.origin !== origin ||
    (process.env.NODE_ENV === "production" && url.protocol !== "https:")
  )
    throw new ConfigurationError(
      "APP_ORIGIN_INVALID",
      "APP_ORIGIN must be an exact HTTP/HTTPS origin; production requires HTTPS.",
    );
  return { secret, origin, secure: url.protocol === "https:" };
}

export function databaseUrl(value = applicationConnectionValue()) {
  if (!value)
    throw new ConfigurationError(
      "DATABASE_URL_MISSING",
      "Configure DATABASE_URL with your Neon PostgreSQL connection string in .env.local and restart the server.",
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigurationError(
      "DATABASE_URL_INVALID",
      "DATABASE_URL must be a valid PostgreSQL connection string.",
    );
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    url.pathname.length < 2 ||
    url.hostname.toLowerCase() === "host"
  )
    throw new ConfigurationError(
      "DATABASE_URL_INVALID",
      "Replace DATABASE_URL with a real PostgreSQL connection string, including the database name.",
    );
  return url;
}

export function adminSetupIssues() {
  const issues: { code: string; message: string }[] = [];
  for (const check of [authConfig, databaseUrl]) {
    try {
      check();
    } catch (error) {
      if (!(error instanceof ConfigurationError)) throw error;
      issues.push({ code: error.code, message: error.message });
    }
  }
  return issues;
}
