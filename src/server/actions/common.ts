"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { run } from "@/lib/action";
import { getActor, clearSessionCookie, readSessionCookie } from "@/lib/auth/current";
import { destroySession } from "@/lib/auth/service";
import { requireActor } from "@/lib/auth/guards";
import { isAdminRole } from "@/lib/permissions";

export async function logoutAction() {
  // Administrators go back to their own sign-in page.
  const to = isAdminRole((await getActor())?.role) ? "/admin" : "/login";
  if (env.authProvider === "supabase") {
    const { supabaseServer } = await import("@/lib/auth/supabase");
    await (await supabaseServer()).auth.signOut();
  } else {
    await destroySession(await readSessionCookie());
    await clearSessionCookie();
  }
  redirect(to);
}

export async function listNotificationsAction() {
  return run(async () => {
    const actor = requireActor(await getActor());
    const [items, unread] = await Promise.all([
      db.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 20 }),
      db.notification.count({ where: { userId: actor.id, readAt: null } }),
    ]);
    return { items, unread };
  });
}

export async function markNotificationsReadAction(ids?: string[]) {
  return run(async () => {
    const actor = requireActor(await getActor());
    await db.notification.updateMany({ where: { userId: actor.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) }, data: { readAt: new Date() } });
    return true;
  });
}
