export type EventSheet = { title: string; date: string; page: number };
export type EventPublication = { events: EventSheet[]; publishedAt: string; version: string };
export const MAX_PDF_BYTES = 4_000_000;

export function formatEventDate(date: string) {
  if (!date) return "";
  const day = new Date(date + "T12:00:00Z");
  return Number.isNaN(day.getTime()) ? date : new Intl.DateTimeFormat("en-US", {
    weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
  }).format(day);
}
