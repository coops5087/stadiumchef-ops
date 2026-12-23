import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const OWNER_COOKIE = "stadium_one_sheet_owner";
export const OWNER_AGE = 7 * 24 * 60 * 60;
const secret = () => process.env.ONE_SHEET_OWNER_PASSWORD_HASH || "";

function equal(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function verifyOwnerPassword(value: unknown) {
  if (typeof value !== "string" || value.length < 1 || value.length > 128) return false;
  const [salt, hash] = secret().split(".");
  if (!salt || !hash) return false;
  try {
    const expected = Buffer.from(hash, "base64url");
    if (expected.length !== 64) return false;
    const actual = await new Promise<Buffer>((resolve, reject) => scrypt(value, Buffer.from(salt, "base64url"), 64, (err, key) => err ? reject(err) : resolve(key)));
    return equal(expected, actual);
  } catch { return false; }
}
function sign(payload: string) {
  return createHmac("sha256", secret()).update("one-sheet-owner:" + payload).digest("base64url");
}
export function newOwnerSession() {
  const payload = Math.floor(Date.now()/1000 + OWNER_AGE) + "." + randomBytes(16).toString("base64url");
  return payload + "." + sign(payload);
}
export function isOwnerSession(value?: string) {
  if (!secret() || !value) return false;
  const [expiry, nonce, signature, ...rest] = value.split(".");
  if (rest.length || !/^\d+$/.test(expiry) || !/^[\w-]{22}$/.test(nonce || "") || !signature) return false;
  const exp = Number(expiry);
  const now = Math.floor(Date.now()/1000);
  return exp > now && exp <= now + OWNER_AGE && equal(Buffer.from(signature), Buffer.from(sign(expiry + "." + nonce)));
}
export function sameOrigin(request: Request) {
  // Browser writes are only accepted from this deployment's origin.
  return request.headers.get("origin") === new URL(request.url).origin;
}
