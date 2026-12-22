import { timingSafeEqual, createHmac, randomBytes } from "node:crypto";
import { links, validateLink, type LinkId } from "./ops-link-config";
export type Role = "staff" | "chef" | "manager" | "owner";
const roles: Role[] = ["staff", "chef", "manager", "owner"];
const permissions: Record<Role, LinkId[]> = {
  staff: ["push-crew", "food-team", "temp-capture"],
  chef: ["push-crew", "food-team", "food-chef", "temp-capture"],
  manager: ["push-crew", "push-manager", "food-team", "temp-capture", "temp-review"],
  owner: Object.keys(links) as LinkId[],
};
export const cookieName = "stadium_ops_session";
export const lifetime = 180 * 24 * 60 * 60;
export const noCache = { "Cache-Control": "private, no-store, max-age=0", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
function config(name: string): Record<string, string> {
  try { return JSON.parse(process.env[name] || "{}"); } catch { return {}; }
}
function secret(role: Role) { return config("HUB_ACCESS_KEYS")[role]; }
function same(a: string, b: string) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
export function authenticate(token: unknown): Role | null {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return roles.find(role => same(token, secret(role))) ?? null;
}
function signature(payload: string, key: string) { return createHmac("sha256", key).update(payload).digest("base64url"); }
export function createSession(role: Role) {
  const payload = [role, Math.floor(Date.now() / 1000) + lifetime, randomBytes(16).toString("base64url")].join(".");
  return payload + "." + signature(payload, secret(role));
}
export function readSession(value: string | undefined): Role | null {
  if (!value || value.length > 256) return null;
  const [r, expires, nonce, sig, extra] = value.split(".");
  const role = r as Role;
  if (extra !== undefined || !roles.includes(role) || !/^\d+$/.test(expires) || Number(expires) <= Date.now() / 1000 || !nonce || !sig || !secret(role)) return null;
  return same(sig, signature([role, expires, nonce].join("."), secret(role))) ? role : null;
}
export function destination(role: Role, id: string): string | null {
  if (!permissions[role].includes(id as LinkId)) return null;
  const spec = links[id as LinkId];
  const url = config("HUB_APP_LINKS")[id];
  return typeof url === "string" ? validateLink(spec, url) : null;
}
export const available = (role: Role) => permissions[role].filter(id => !!destination(role, id));
export const authorized = (role: Role) => permissions[role];
export function shareLinks(role: Role): Record<string, string> | undefined {
  if (role !== "owner") return undefined;
  return Object.fromEntries(roles.filter(r => r !== "owner" && !!secret(r)).map(r => [r, "https://stadiumchef-ops.vercel.app/activate#access=" + secret(r)]));
}
