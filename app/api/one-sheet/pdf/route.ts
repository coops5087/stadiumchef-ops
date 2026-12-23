import { currentSheet, currentPdf } from "../../../one-sheet-store";
import { splitEventPDF } from "../../../one-sheet-split";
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
    const pathname = current.eventFiles?.[String(page)];
    const data = await currentPdf(pathname || current.pathname);
    if (!data || data.statusCode !== 200) return new Response("The one-sheet is unavailable.", {status:404});
    // Older publications are also served as an individual PDF before their next upload.
    const body = pathname ? data.stream : await splitEventPDF(await new Response(data.stream).arrayBuffer(),current.events,page);
    const title = event.title.replace(/[^a-z0-9 -]/gi,"").trim().replace(/\s+/g,"-") || "Culinary";
    return new Response(body, { headers: {
      "Content-Type":"application/pdf",
      "Content-Disposition":'inline; filename="'+event.date+'-'+title+'-One-Sheet.pdf"',
      "Content-Length": String(pathname ? data.blob.size : (body as Buffer).length),
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff",
      "X-Robots-Tag":"noindex, nofollow"
    }});
  } catch { return new Response("Unable to open the one-sheet. Please try again.", {status:503}); }
}
