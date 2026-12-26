import "server-only";
import { PDFDocument } from "pdf-lib";
import type { EventSheet } from "./one-sheet-types";

// A culinary one-sheet is exactly one page, even if the source has
// continuation pages or instructions intended only for the publisher.
async function copyPage(source: PDFDocument, page: number) {
  if (!Number.isInteger(page) || page < 1 || page > source.getPageCount()) {
    throw new Error("Event page not found");
  }
  const out = await PDFDocument.create();
  const [first] = await out.copyPages(source, [page - 1]);
  out.addPage(first);
  return Buffer.from(await out.save());
}

export async function eventPDF(source: PDFDocument, events: EventSheet[], firstPage: number) {
  if (!events.some(e => e.page === firstPage)) throw new Error("Event page not found");
  return copyPage(source, firstPage);
}

export async function splitEventPDF(bytes: ArrayBuffer, events: EventSheet[], firstPage: number) {
  return eventPDF(await PDFDocument.load(bytes), events, firstPage);
}

export async function firstPagePDF(bytes: ArrayBuffer) {
  const source = await PDFDocument.load(bytes);
  if (source.getPageCount() === 1) return Buffer.from(bytes);
  return copyPage(source, 1);
}
