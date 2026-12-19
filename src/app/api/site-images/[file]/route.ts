import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { MIME_BY_EXT, storage } from "@/lib/storage";
import { SITE_IMAGE_PREFIX } from "@/lib/services/landing";

/**
 * Images admins uploaded for the public website. Only files under the website's own prefix are served, so
 * private uploads can't be reached here. Each upload gets a new name, so browsers may keep them for good.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^[\w-]+\.(jpe?g|png|webp)$/i.test(file)) return NextResponse.json({ error: "File not found" }, { status: 404 });
  try {
    const data = await storage().get(`${SITE_IMAGE_PREFIX}/${file}`);
    return new NextResponse(new Uint8Array(data), {
      headers: { "Content-Type": MIME_BY_EXT[path.extname(file).toLowerCase()]!, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
