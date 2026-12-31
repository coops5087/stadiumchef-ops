import { NextRequest, NextResponse } from "next/server";
import { destination, noCache } from "../../../hub-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const readActions = new Set(["state", "push-config"]);
const writeActions = new Set(["subscribe", "unsubscribe"]);
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noCache });
const unavailable = () => reply({ error: "Game Day Builds is temporarily unavailable. Try again." }, 503);

function sameOrigin(request: NextRequest) {
  try {
    const origin = new URL(request.headers.get("origin") || "");
    return origin.host === request.headers.get("host") &&
      (origin.protocol === "https:" || (origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname)));
  } catch { return false; }
}

// Only the staff role is used. Never pass through arbitrary paths or browser-supplied auth headers.
async function forward(action: string, method: "GET" | "POST", body?: string) {
  const link = destination("food-team");
  if (!link) return unavailable();
  const teamURL = new URL(link);
  const token = teamURL.pathname.split("/")[2];
  try {
    const r = await fetch(new URL("/api/" + action, teamURL.origin), {
      method,
      headers: {
        "X-Ready-Key": token,
        ...(method === "POST" ? { Origin: teamURL.origin, "Content-Type": "application/json" } : {}),
      },
      body,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const result = await r.json();
    if (!r.ok) {
      const known = typeof result?.error === "string" ? result.error : "";
      if (r.status === 400 || r.status === 409) return reply({ error: known || "Unable to register this device." }, r.status);
      return unavailable();
    }
    if (action === "state") {
      if (!Array.isArray(result.menu)) return unavailable();
      const current = result.event;
      const event = current && typeof current.id === "string" && typeof current.name === "string" && typeof current.date === "string" ? { id: current.id, name: current.name, date: current.date } : null;
      return reply({ event, menu: result.menu.map(({ id, name, readyAt, quantity }: { id: string; name: string; readyAt: string | null; quantity: number | null }) => ({ id, name, readyAt, quantity })) });
    }
    if (action === "push-config") {
      if (typeof result.publicKey !== "string" || !/^[A-Za-z0-9_-]{87}$/.test(result.publicKey)) return unavailable();
      return reply({ publicKey: result.publicKey });
    }
    return result?.ok === true ? reply({ ok: true }) : unavailable();
  } catch { return unavailable(); }
}

export async function GET(_request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  if (!readActions.has(action)) return reply({ error: "Not found." }, 404);
  return forward(action, "GET");
}

export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  if (!writeActions.has(action)) return reply({ error: "Not found." }, 404);
  if (!sameOrigin(request) || !request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Open Game Day Builds in Stadium Ops first." }, 403);
  }
  if (Number(request.headers.get("content-length") || 0) > 6000) return reply({ error: "Request too large." }, 413);
  try {
    const raw = await request.text();
    if (raw.length > 6000) return reply({ error: "Request too large." }, 413);
    const b = JSON.parse(raw);
    if (!b || typeof b.endpoint !== "string" || (action === "subscribe" &&
      (typeof b.keys?.p256dh !== "string" || typeof b.keys?.auth !== "string"))) {
      return reply({ error: "Invalid device subscription." }, 400);
    }
    // The existing readiness backend validates allowed push-service endpoints and keys.
    const clean = action === "subscribe" ? { endpoint: b.endpoint, keys: { p256dh: b.keys.p256dh, auth: b.keys.auth } } : { endpoint: b.endpoint };
    return forward(action, "POST", JSON.stringify(clean));
  } catch { return reply({ error: "Invalid device subscription." }, 400); }
}
