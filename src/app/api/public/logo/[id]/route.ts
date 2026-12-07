import { loadLogo } from "@/lib/server/logoStore";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/public/logo/[id]">) {
  const { id } = await ctx.params;
  const logo = /^[0-9a-f-]{36}$/i.test(id) ? await loadLogo(id) : null;
  if (!logo) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  return new Response(new Uint8Array(logo.data), {
    headers: {
      "Content-Type": logo.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
