import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { sendInterviewReminders } from "@/lib/services/hiring";

/** Call every ~15 min from a scheduler: `curl -H "Authorization: Bearer $CRON_SECRET" $APP_URL/api/cron/reminders` */
export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? "";
  if (!env.cronSecret || !safeEqual(auth, `Bearer ${env.cronSecret}`)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const sent = await sendInterviewReminders();
  return NextResponse.json({ ok: true, remindersSent: sent });
}
export const GET = POST;
