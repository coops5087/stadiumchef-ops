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
    // The short public address is an installation doorway, not a second
    // web-app origin. Keep existing app sessions and push subscriptions on
    // the canonical StadiumOps host.
    const installHosts = ["stadiumops\\.app", "www\\.stadiumops\\.app"];
    const installRedirects = installHosts.flatMap(value => [
      { source: "/", has: [{ type: "host" as const, value }], destination: "https://stadiumops-app.vercel.app/install", permanent: false },
      { source: "/:path+", has: [{ type: "host" as const, value }], destination: "https://stadiumops-app.vercel.app/:path+", permanent: false },
    ]);
    // Keep notifications from the original demo worker working even before
    // its update installs. The request ID query is passed through.
    const chefPageRedirect = { source: "/suites/menu-allergens", has: [{ type: "query" as const, key: "chefPage" }], destination: "/suites/menu-allergens/chef-pages", permanent: false };
    if (COST_MENU_ENABLED) return [...installRedirects, chefPageRedirect];
    // Disable both legacy UI entry points and existing API access, without
    // changing or removing any retained data. 307 redirects are reversible.
    return [
      ...installRedirects,
      chefPageRedirect,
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
    "/api/assistant": pdfRuntime,
    "/api/document-preview/**": pdfRuntime,
    "/api/staffing-grids": pdfRuntime,
    "/api/suites/event-planner/parse": pdfRuntime,
    "/cost-a-menu/[[...part]]": ["./app/cost-a-menu/_module/**/*"]
  }
};
export default nextConfig;
