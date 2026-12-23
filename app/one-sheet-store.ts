import "server-only";
import { randomUUID } from "node:crypto";
import { get, put } from "@vercel/blob";
import type { EventPublication, EventSheet } from "./one-sheet-types";

type Manifest = EventPublication & { pathname: string };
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
export function publicPublication(data: Manifest | null): EventPublication | null {
  return data ? { events: data.events, publishedAt: data.publishedAt, version: data.version } : null;
}
export async function publishSheet(file: File, events: EventSheet[]) {
  const version = randomUUID(), pathname = "one-sheets/" + version + ".pdf";
  await put(pathname, file, { ...privateAccess, contentType: "application/pdf" });
  const data: Manifest = { events, pathname, version, publishedAt: new Date().toISOString() };
  // Commit the new pointer only after the whole PDF is stored.
  await put(CURRENT, JSON.stringify(data), {
    ...privateAccess, contentType: "application/json", allowOverwrite: true, cacheControlMaxAge: 60
  });
  return publicPublication(data);
}
