import type { NextConfig } from "next";
const pdfRuntime = [
      "./node_modules/@napi-rs/canvas/**/*",
      "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/cmaps/**/*",
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      "./node_modules/pdfjs-dist/wasm/**/*"
];
const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "@napi-rs/canvas"],
  outputFileTracingIncludes: {
    "/api/one-sheet/owner": pdfRuntime,
    "/api/document-preview/**": pdfRuntime,
    "/api/staffing-grids": pdfRuntime,
    "/cost-a-menu/[[...part]]": ["./app/cost-a-menu/_module/**/*"]
  }
};
export default nextConfig;
