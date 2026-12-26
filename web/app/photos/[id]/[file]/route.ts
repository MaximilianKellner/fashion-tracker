// Fotos der Kleidungsstücke: wardrobe/<id>/photo-N.webp
import { servePhoto } from "@/lib/serve-photo";

export async function GET(req: Request, ctx: RouteContext<"/photos/[id]/[file]">) {
  const { id, file } = await ctx.params;
  return servePhoto("items", id, file, req);
}
