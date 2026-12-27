import type { NextConfig } from "next";
import { COST_MENU_ENABLED } from "./app/feature-flags";
const pdfRuntime = [
      "./node_modules/@napi-rs/canvas/**/*",
      "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/cmaps/**/*",
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      "./node_modules/pdfjs-dist/wasm/**/*"
];
const nextConfig: NextConfig = {
  async redirects() {
    if (COST_MENU_ENABLED) return [];
    // Disable both legacy UI entry points and existing API access, without
    // changing or removing any retained data. 307 redirects are reversible.
    return [
      { source: "/cost-a-menu/api/:path*", destination: "/api/cost-menu-paused", permanent: false },
      { source: "/api/cost-prices", destination: "/api/cost-menu-paused", permanent: false },
      { source: "/api/cost-recipes", destination: "/api/cost-menu-paused", permanent: false },
      { source: "/cost-a-menu/:path*", destination: "/", permanent: false },
      { source: "/cost-a-menu.html", destination: "/", permanent: false },
    ];
  },
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "@napi-rs/canvas"],
  outputFileTracingIncludes: {
    "/api/one-sheet/owner": pdfRuntime,
    "/api/document-preview/**": pdfRuntime,
    "/api/staffing-grids": pdfRuntime,
    "/cost-a-menu/[[...part]]": ["./app/cost-a-menu/_module/**/*"]
  }
};
export default nextConfig;
