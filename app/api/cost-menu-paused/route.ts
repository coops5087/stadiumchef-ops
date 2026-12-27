// Old tabs may still attempt requests after the costing feature is retired.
// A temporary, uncached response prevents any reads or writes to its storage.
function paused() {
  return Response.json(
    { error: "Cost a Menu Item is temporarily unavailable." },
    { status: 503, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } }
  );
}
export const GET = paused;
export const POST = paused;
export const PUT = paused;
export const PATCH = paused;
export const DELETE = paused;
