import "server-only";
import { PDFDocument } from "pdf-lib";
import type { EventSheet } from "./one-sheet-types";

export async function eventPDF(source: PDFDocument, events: EventSheet[], firstPage: number) {
  const starts = [...new Set(events.map(e=>e.page))].sort((a,b)=>a-b);
  if (!starts.includes(firstPage)||firstPage>source.getPageCount()) throw new Error("Event page not found");
  const next = starts.find(p=>p>firstPage) || source.getPageCount()+1;
  const out = await PDFDocument.create();
  const pages = await out.copyPages(source, Array.from({length:next-firstPage},(_,i)=>firstPage+i-1));
  pages.forEach(p=>out.addPage(p));
  return Buffer.from(await out.save());
}

export async function splitEventPDF(bytes: ArrayBuffer, events: EventSheet[], firstPage: number) {
  return eventPDF(await PDFDocument.load(bytes),events,firstPage);
}
