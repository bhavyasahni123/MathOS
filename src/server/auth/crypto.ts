import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { argon2id, hash, verify } from "argon2";
export const passwordOptions = {
  type: argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
} as const;
export function hashPassword(password: string) {
  if (password.length === 0) throw new Error("Password cannot be empty.");
  return hash(password, passwordOptions);
}
export async function verifyPassword(encoded: string, password: string) {
  if (!encoded.startsWith("$argon2id$")) return false;
  try {
    return await verify(encoded, password);
  } catch {
    return false;
  }
}
export const newToken = () => randomBytes(32).toString("base64url");
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const csrfToken = (secret: string, token: string) =>
  createHmac("sha256", secret)
    .update(`mathos:csrf:${token}`)
    .digest("base64url");
export function equalToken(a: string, b: string) {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
