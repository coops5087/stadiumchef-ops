import "server-only";
import { MAX_PDF_BYTES, type EventSheet } from "./one-sheet-types";

function isoDate(year: number, month: number, day: number) {
  if (year < 100) year += 2000;
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return "";
  const date = new Date(Date.UTC(year, month-1, day));
  if (date.getUTCMonth() !== month-1 || date.getUTCDate() !== day) return "";
  return date.toISOString().slice(0,10);
}
function findDate(line: string) {
  const iso = line.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return isoDate(+iso[1], +iso[2], +iso[3]);
  const match = line.match(/\b(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}|\d{2})\b/);
  if (match) return isoDate(+match[3], +match[1], +match[2]);
  const long = line.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/i);
  if (long) return isoDate(+long[3], ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(long[1].slice(0,3).toLowerCase())+1, +long[2]);
  return "";
}
export async function inspectPdf(file: File) {
  if (!file.size || file.size > MAX_PDF_BYTES) throw new Error("Choose a PDF under 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.slice(0,5)) !== "%PDF-") throw new Error("Choose a valid PDF file.");
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({data: bytes});
  try {
    const result = await parser.getText();
    if (!result.pages.length || result.pages.length > 30) throw new Error("Choose a PDF with 1–30 pages.");
    const events: EventSheet[] = [];
    for (const p of result.pages) {
      const lines = p.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0,12);
      const marker = lines.findIndex(l => /culinary\s+one[\s-]*sheet/i.test(l));
      const header = lines.slice(marker < 0 ? 0 : marker + 1, marker < 0 ? 7 : marker + 7);
      const venue = header.findIndex(l => /mercedes.benz stadium/i.test(l));
      const match = header.find(l => /\b(vs\.?|versus|v\.)\s+/i.test(l));
      const title = (match || (venue > 0 ? header[venue-1] : marker >= 0 && header[0] && !findDate(header[0]) ? header[0] : "") || "").slice(0,120);
      const date = (venue >= 0 ? findDate(header[venue]) : "") || header.map(findDate).find(Boolean) || "";
      if (title && date && !events.some(e => e.title.toLowerCase() === title.toLowerCase() && e.date === date)) events.push({ title, date, page: p.num });
    }
    if (!events.length) events.push({ title: "", date: "", page: 1 });
    return { events, pages: result.pages.length };
  } finally { await parser.destroy(); }
}
export function validateEvents(value: unknown, pages: number): EventSheet[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 30) throw new Error("Enter at least one event.");
  const rows = value.map(row => {
    const title = typeof row?.title === "string" ? row.title.trim() : "";
    const date = typeof row?.date === "string" ? row.date : "";
    const page = Number(row?.page);
    if (!title || title.length > 120 || !/^20\d{2}-\d{2}-\d{2}$/.test(date) || findDate(date) !== date || !Number.isInteger(page) || page < 1 || page > pages) {
      throw new Error("Every event needs a name, valid date and page number.");
    }
    return { title, date, page };
  });
  return rows.sort((a,b) => a.date.localeCompare(b.date) || a.page-b.page);
}
