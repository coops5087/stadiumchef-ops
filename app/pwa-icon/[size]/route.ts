// Preserve the existing icon endpoints used by installed apps and notifications.
export async function GET(_request: Request, context: { params: Promise<{ size: string }> }) {
  const { size } = await context.params;
  if (size !== "192" && size !== "512") return new Response("Not found", { status: 404 });
  return new Response(null, {
    status: 307,
    headers: {
      Location: `/stadiumops-icon-${size}.png`,
      "Cache-Control": "no-cache",
    },
  });
}
