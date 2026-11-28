import { NextResponse } from "next/server";
import { getActor } from "@/lib/auth/current";
import { eventCertificatePdf } from "@/lib/services/events";
import { toActionError } from "@/lib/action";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const pdf = await eventCertificatePdf(await getActor(), (await params).id);
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="certificate.pdf"` } });
  } catch (e) {
    return NextResponse.json({ error: toActionError(e).error }, { status: 404 });
  }
}
