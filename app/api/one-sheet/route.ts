import { currentSheet, publicPublication } from "../../one-sheet-store";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET() {
  try {
    return Response.json({ publication: publicPublication(await currentSheet()) }, { headers: {"Cache-Control":"no-store"} });
  } catch {
    return Response.json({ error: "Unable to load the current one-sheet." }, {status:503,headers:{"Cache-Control":"no-store"}});
  }
}
