import { currentSheet, currentPdf } from "../../../one-sheet-store";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  try {
    const current = await currentSheet();
    if (!current) return new Response("No one-sheet has been published.", {status:404});
    const data = await currentPdf(current.pathname);
    if (!data || data.statusCode !== 200) return new Response("The one-sheet is unavailable.", {status:404});
    return new Response(data.stream, { headers: {
      "Content-Type":"application/pdf",
      "Content-Disposition":'inline; filename="Culinary-One-Sheet.pdf"',
      "Content-Length": String(data.blob.size),
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff",
      "X-Robots-Tag":"noindex, nofollow"
    }});
  } catch { return new Response("Unable to open the one-sheet. Please try again.", {status:503}); }
}
