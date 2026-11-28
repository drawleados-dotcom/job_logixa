import { NextResponse, type NextRequest } from "next/server";
import path from "node:path";
import { storage, verifyLocalSignature, MIME_BY_EXT } from "@/lib/storage";

/**
 * Serves private files for the local storage provider. Access requires a valid,
 * unexpired HMAC signature minted server-side after an authorization check.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const key = sp.get("key") ?? "";
  const exp = Number(sp.get("exp"));
  const sig = sp.get("sig") ?? "";
  const dl = sp.get("dl") ?? undefined;
  if (!verifyLocalSignature(key, exp, sig, dl)) return NextResponse.json({ error: "Link expired or invalid" }, { status: 403 });
  try {
    const data = await storage().get(key);
    const type = MIME_BY_EXT[path.extname(key).toLowerCase()] ?? "application/octet-stream";
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "Content-Disposition": `${dl ? "attachment" : "inline"}; filename="${(dl ?? path.basename(key)).replace(/"/g, "")}"`,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
