import "server-only";
export class CmsError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}
export class ConfigurationError extends CmsError {
  constructor(
    public code: string,
    message: string,
  ) {
    super(503, message);
    this.name = "ConfigurationError";
  }
}

// Deliberately exclude driver messages, queries, URLs, and environment values.
export function serverFailure(error: unknown) {
  if (error instanceof ConfigurationError)
    return { code: error.code, message: error.message };
  let cause: unknown = error;
  for (
    let depth = 0;
    depth < 6 && cause && typeof cause === "object";
    depth++
  ) {
    const code = "code" in cause ? String(cause.code) : "";
    if (code === "42P01" || code === "42703")
      return {
        code: "DATABASE_SCHEMA_MISSING",
        message:
          "Database schema is not ready. Run npm.cmd run db:migrate against the configured database.",
      };
    if (
      [
        "ECONNREFUSED",
        "ENOTFOUND",
        "ETIMEDOUT",
        "ECONNRESET",
        "28P01",
        "28000",
        "3D000",
        "CERT_HAS_EXPIRED",
        "DEPTH_ZERO_SELF_SIGNED_CERT",
        "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
      ].includes(code)
    )
      return {
        code: "DATABASE_CONNECTION_FAILED",
        message:
          "Database connection failed. Check DATABASE_URL, Neon availability, and TLS settings.",
      };
    cause = "cause" in cause ? cause.cause : null;
  }
  return {
    code: "ADMIN_SERVICE_UNAVAILABLE",
    message:
      "Admin service unavailable. Check server configuration and database connectivity.",
  };
}
export function reportServerFailure(error: unknown, context: string) {
  const failure = serverFailure(error);
  console.error(`[MATH/OS ${context}] ${failure.code}: ${failure.message}`);
  return failure;
}
export function invariant(
  value: unknown,
  status: number,
  message: string,
): asserts value {
  if (!value) throw new CmsError(status, message);
}
