import { ImageResponse } from "next/og";
import { createElement as h } from "react";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ size: string }> }) {
  const { size } = await context.params;
  if (size !== "192" && size !== "512") return new Response("Not found", { status: 404 });
  const n = Number(size);
  return new ImageResponse(
    h("div", { style: { width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#111214", color: "#fff", border: n * .035 + "px solid #9d1720" } },
      h("div", { style: { display: "flex", fontSize: n * .162, fontWeight: 800, letterSpacing: -n * .009, lineHeight: 1 } }, "STADIUM"),
      h("div", { style: { display: "flex", fontSize: n * .25, fontWeight: 800, color: "#ed343a", letterSpacing: n * .025 } }, "OPS"),
    ),
    { width: n, height: n, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
