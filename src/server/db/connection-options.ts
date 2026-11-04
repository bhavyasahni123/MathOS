import "server-only";
import { ConfigurationError } from "../errors";

type ConnectionEnvironment = Record<string, string | undefined>;

// Neon env pull uses DATABASE_URL (pooled) and DATABASE_URL_UNPOOLED.
// Also accept the owner's existing DATABASE_URL_POOLED alias.
export function applicationConnectionValue(
  env: ConnectionEnvironment = process.env,
) {
  const canonical = env.DATABASE_URL;
  if (canonical) {
    try {
      if (new URL(canonical).hostname.includes("-pooler.")) return canonical;
    } catch {
      throw new ConfigurationError(
        "DATABASE_URL_INVALID",
        "DATABASE_URL must be a valid PostgreSQL connection string.",
      );
    }
  }
  return env.DATABASE_URL_POOLED || canonical;
}

export function migrationConnectionValue(
  env: ConnectionEnvironment = process.env,
) {
  const value =
    env.DATABASE_MIGRATION_URL || env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
  if (!value)
    throw new ConfigurationError(
      "DATABASE_MIGRATION_URL_MISSING",
      "Configure DATABASE_URL_UNPOOLED or DATABASE_MIGRATION_URL with a direct PostgreSQL connection string.",
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigurationError(
      "DATABASE_MIGRATION_URL_INVALID",
      "The migration connection must be a valid PostgreSQL URL.",
    );
  }
  if (url.hostname.includes("-pooler."))
    throw new ConfigurationError(
      "DATABASE_MIGRATION_URL_POOLED",
      "Migrations require a direct connection. Configure DATABASE_URL_UNPOOLED or DATABASE_MIGRATION_URL instead of a pooler URL.",
    );
  return value;
}
