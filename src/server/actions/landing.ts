"use server";
import { revalidatePath } from "next/cache";
import { run } from "@/lib/action";
import { getActor } from "@/lib/auth/current";
import * as landing from "@/lib/services/landing";

const refresh = () => { revalidatePath("/", "layout"); };

export async function saveLandingDraftAction(content: unknown) {
  return run(async () => { await landing.saveLandingDraft(await getActor(), content); refresh(); return true; }, "Draft saved");
}
export async function publishLandingAction(content: unknown, note?: string) {
  return run(async () => { await landing.publishLanding(await getActor(), content, note); refresh(); return true; }, "Published. The website shows it now.");
}
export async function discardLandingDraftAction() {
  return run(async () => { await landing.discardLandingDraft(await getActor()); refresh(); return true; }, "Draft discarded");
}
export async function restoreLandingAction(versionId: string) {
  return run(async () => { await landing.restoreLanding(await getActor(), versionId); refresh(); return true; }, "That version is live again");
}
/** FormData: file. Returns the image's public address. */
export async function uploadSiteImageAction(fd: FormData) {
  return run(async () => ({ src: await landing.uploadSiteImage(await getActor(), fd.get("file") as File | null) }));
}
