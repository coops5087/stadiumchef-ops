import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { inspectPdf, validateEvents } from "../../../one-sheet-parser";
import { currentSheet, publicPublication, publishSheet } from "../../../one-sheet-store";
import { MAX_PDF_BYTES, type EventSheet } from "../../../one-sheet-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const err = (error: string, status: number = 400) => NextResponse.json({ error }, { status, headers });
const allowed = new Set(["sbishop@levyrestaurants.com", "mcooper@levyrestaurants.com"]);
function authorized(request: NextRequest) {
  const hash = process.env.ONE_SHEET_EMAIL_PUBLISHER_SHA256;
  const key = request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!hash || !/^[a-f0-9]{64}$/.test(hash) || !key) return false;
  return timingSafeEqual(createHash("sha256").update(key).digest(), Buffer.from(hash, "hex"));
}
function eventKey(row: EventSheet) {
  return row.date + ":" + row.title.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}
function todayAtlanta() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export async function POST(request: NextRequest) {
  if (!authorized(request)) return err("Unauthorized.", 401);
  const sender = request.headers.get("x-verified-sender")?.toLowerCase();
  if (!sender || !allowed.has(sender)) return err("Sender not permitted.", 403);
  const action = request.nextUrl.searchParams.get("action");
  if (action !== "inspect" && action !== "publish") return err("Unknown action.");
  if (Number(request.headers.get("content-length") || 0) > MAX_PDF_BYTES + 100_000) return err("Choose a PDF under 4 MB.", 413);
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".pdf")) return err("Choose a PDF file.");
    const inspected = await inspectPdf(file);
    const current = await currentSheet();
    if (action === "inspect") {
      return NextResponse.json({ ...inspected, publication: publicPublication(current) }, { headers });
    }
    const expected = form.get("expectedVersion");
    if (typeof expected !== "string" || expected !== (current?.version || "")) return err("Publication changed. Re-inspect before publishing.", 409);
    let input: unknown;
    try { input = JSON.parse(String(form.get("events"))); }
    catch { return err("Confirm the event names and dates first."); }
    const events = validateEvents(input, inspected.pages);
    const exact = (rows: EventSheet[]) => rows.map(e => eventKey(e) + ":" + e.page).sort();
    const blankScan = inspected.pages === 1 && inspected.events.length === 1 &&
      !inspected.events[0].title && !inspected.events[0].date;
    if (blankScan) {
      // Only the scoped uploader can attest to a visually inspected, single-page scan.
      if (form.get("verifiedScan") !== "1" || events.length !== 1 || events[0].page !== 1)
        return err("Scanned event labels require visual review.", 422);
    } else {
      const detected = validateEvents(inspected.events, inspected.pages);
      if (JSON.stringify(exact(events)) !== JSON.stringify(exact(detected))) return err("Event labels require owner review.", 422);
    }
    if (new Set(events.map(eventKey)).size !== events.length) return err("Duplicate events require owner review.", 422);
    const today = todayAtlanta();
    if (!events.some(e => e.date >= today)) return err("Only past events were detected.", 422);
    const incoming = new Set(events.map(eventKey));
    if (current?.events.some(e => e.date >= today && !incoming.has(eventKey(e)))) return err("This file would replace a separate upcoming event. Owner review required.", 409);
    return NextResponse.json({ publication: await publishSheet(file, events) }, { headers });
  } catch {
    return err("The PDF could not be processed or saved. Owner review required.", 422);
  }
}
