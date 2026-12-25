"use server";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { run } from "@/lib/action";
import { getActor } from "@/lib/auth/current";
import * as plans from "@/lib/services/plans";
import * as templates from "@/lib/services/resume-templates";
import type { PlanInput, PlanRequestInput } from "@/lib/plans";
import type { ResumeTemplateInput, templateColorsSchema } from "@/lib/resume-templates";

/** Plans and templates show in every portal, so a change refreshes them all. */
const refresh = () => revalidatePath("/", "layout");

// ───────── Super Admin ─────────

export async function savePlanAction(id: string | null, values: PlanInput) {
  return run(async () => { await plans.savePlan(await getActor(), id, values); refresh(); return true; }, id ? "Plan saved" : "Plan added");
}
export async function planActiveAction(id: string, active: boolean) {
  return run(async () => { await plans.setPlanActive(await getActor(), id, active); refresh(); return true; }, active ? "Plan is on sale" : "Plan hidden");
}
export async function deletePlanAction(id: string, password: string) {
  return run(async () => { await plans.deletePlan(await getActor(), id, password); refresh(); return true; }, "Plan deleted");
}
export async function approvePlanRequestAction(id: string, note?: string) {
  return run(async () => { await plans.decidePlanRequest(await getActor(), id, true, note); refresh(); return true; }, "Plan activated, and they were told");
}
export async function declinePlanRequestAction(id: string, note?: string) {
  return run(async () => { await plans.decidePlanRequest(await getActor(), id, false, note); refresh(); return true; }, "Request declined, and they were told");
}
export async function studentPlanAction(studentId: string, values: plans.StudentSubscriptionInput) {
  return run(async () => { await plans.setStudentPlan(await getActor(), studentId, values); refresh(); return true; }, "Plan saved");
}

export async function saveTemplateAction(id: string | null, values: ResumeTemplateInput) {
  return run(async () => { await templates.saveTemplate(await getActor(), id, values); refresh(); return true; }, id ? "Template saved" : "Template added");
}
export async function templateActiveAction(id: string, active: boolean) {
  return run(async () => { await templates.setTemplateActive(await getActor(), id, active); refresh(); return true; }, active ? "Students can use the template" : "Template hidden from students");
}
export async function deleteTemplateAction(id: string, password: string) {
  return run(async () => { await templates.deleteTemplate(await getActor(), id, password); refresh(); return true; }, "Template deleted");
}
export async function previewTemplateAction(values: z.input<typeof templateColorsSchema>) {
  return run(async () => templates.previewTemplate(await getActor(), values));
}

// ───────── Students, colleges and companies ─────────

export async function requestPlanAction(values: PlanRequestInput) {
  return run(async () => { await plans.requestPlan(await getActor(), values); refresh(); return true; }, "Request sent. Talentsphere will contact you about the payment");
}
export async function cancelPlanRequestAction() {
  return run(async () => { await plans.cancelPlanRequest(await getActor()); refresh(); return true; }, "Request cancelled");
}
