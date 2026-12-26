import "server-only";
import { randomUUID } from "node:crypto";
import { get, put } from "@vercel/blob";
import { PDFDocument } from "pdf-lib";
import { eventPDF, firstPagePDF, splitEventPDF } from "./one-sheet-split";
import type { EventPublication, EventSheet } from "./one-sheet-types";

type Manifest = EventPublication & { pathname: string; eventFiles?: Record<string,string> };
const CURRENT = "one-sheets/current.json";
const privateAccess = { access: "private" as const };
export async function currentSheet(): Promise<Manifest | null> {
  const result = await get(CURRENT, { ...privateAccess, useCache: false });
  if (!result || result.statusCode !== 200) return null;
  const data: Manifest = await new Response(result.stream).json();
  if (!Array.isArray(data.events) || !/^one-sheets\/[0-9a-f-]{36}\.pdf$/.test(data.pathname)) throw new Error("Invalid one-sheet manifest");
  return data;
}
export async function currentPdf(pathname: string) {
  return get(pathname, privateAccess);
}
// Always serve exactly one page, including older stored event PDFs.
export async function readEventPDF(data: Manifest, page: number) {
  if (!data.events.some(event => event.page === page)) return null;
  const path = data.eventFiles?.[String(page)];
  const result = await currentPdf(path || data.pathname);
  if (result?.statusCode !== 200) return null;
  const bytes = await new Response(result.stream).arrayBuffer();
  return path ? firstPagePDF(bytes) : splitEventPDF(bytes, data.events, page);
}
export function publicPublication(data: Manifest | null): EventPublication | null {
  return data ? { events: data.events, publishedAt: data.publishedAt, version: data.version } : null;
}
export async function publishSheet(file: File, events: EventSheet[]) {
  const version = randomUUID(), pathname = "one-sheets/" + version + ".pdf";
  await put(pathname, file, { ...privateAccess, contentType: "application/pdf" });
  const source = await PDFDocument.load(await file.arrayBuffer());
  const starts = [...new Set(events.map(event => event.page))];
  const eventFiles: Record<string,string> = {};
  // Create independent, single-page event PDFs.
  for (const page of starts) {
    const destination = "one-sheets/" + version + "-event-" + page + ".pdf";
    const bytes = await eventPDF(source,events,page);
    await put(destination,bytes,{...privateAccess,contentType:"application/pdf"});
    eventFiles[String(page)] = destination;
  }
  const data: Manifest = { events, pathname, eventFiles, version, publishedAt: new Date().toISOString() };
  // Commit the new pointer only after the whole PDF is stored.
  await put(CURRENT, JSON.stringify(data), {
    ...privateAccess, contentType: "application/json", allowOverwrite: true, cacheControlMaxAge: 60
  });
  return publicPublication(data);
}
