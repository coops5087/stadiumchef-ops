import { currentSheet, readEventPDF } from "../../../one-sheet-store";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const current = await currentSheet();
    if (!current) return new Response("No one-sheet has been published.", {status:404});
    const params = new URL(request.url).searchParams;
    const page = params.has("page") ? Number(params.get("page")) : current.events.length === 1 ? current.events[0].page : 0;
    const event = current.events.find(e=>e.page===page);
    if (!event) return new Response("Select an event from the Stadium Ops dashboard.", {status:400});
    if (params.has("v") && params.get("v")!==current.version) return new Response("A new one-sheet is available. Refresh Stadium Ops and select your event.",{status:409});
    const pdf = await readEventPDF(current, page);
    if (!pdf) return new Response("The one-sheet is unavailable.", {status:404});
    const body = new Uint8Array(pdf);
    const title = event.title.replace(/[^a-z0-9 -]/gi,"").trim().replace(/\s+/g,"-") || "Culinary";
    return new Response(body, { headers: {
      "Content-Type":"application/pdf",
      "Content-Disposition":'inline; filename="'+event.date+'-'+title+'-One-Sheet.pdf"',
      "Content-Length": String(body.length),
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff",
      "X-Robots-Tag":"noindex, nofollow"
    }});
  } catch { return new Response("Unable to open the one-sheet. Please try again.", {status:503}); }
}
