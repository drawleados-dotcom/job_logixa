import { z } from "zod";
import type { BillingCycle, Plan, PlanAudience, SubscriptionPlan } from "@prisma/client";
import { formatMoney, humanize } from "./utils";

/** Plans on sale: what the admin screens, the Plans pages and the services share. Safe for the browser. */

export const PLAN_AUDIENCE_IDS = ["STUDENT", "COLLEGE", "COMPANY"] as const satisfies readonly PlanAudience[];
/** `base`: that portal's address. `seats`: its plans come with team seats. */
export const PLAN_AUDIENCES: Record<PlanAudience, { label: string; one: string; base: string; seats: boolean }> = {
  STUDENT: { label: "Students", one: "student", base: "/student", seats: false },
  COLLEGE: { label: "Colleges", one: "college", base: "/college", seats: true },
  COMPANY: { label: "Corporate", one: "employer", base: "/company", seats: true },
};
export const toPlanAudience = (v?: string): PlanAudience => PLAN_AUDIENCE_IDS.find((a) => a === v) ?? "STUDENT";

export type PlanInfo = Pick<Plan, "id" | "audience" | "name" | "description" | "free" | "monthlyPrice" | "yearlyPrice" | "features" | "seats" | "active" | "highlighted" | "sortOrder">;

const plan = (p: Pick<PlanInfo, "id" | "audience" | "name"> & Partial<PlanInfo>): PlanInfo => ({
  description: null, free: false, monthlyPrice: null, yearlyPrice: null, features: [], seats: null, active: false, highlighted: false, sortOrder: 0, ...p,
});
/**
 * What the Super Admin starts from. The free plans are what everyone has today; the paid ones are only
 * suggestions, and stay hidden until a Super Admin has checked the price and shows them.
 */
export const DEFAULT_PLANS: readonly PlanInfo[] = [
  plan({ id: "student-free", audience: "STUDENT", name: "Free", free: true, active: true, sortOrder: 0, description: "Everything you need to start applying.", features: ["Apply to jobs, internships and drives", "Resume builder and ATS score"] }),
  plan({ id: "student-plus", audience: "STUDENT", name: "Plus", monthlyPrice: 99, yearlyPrice: 999, highlighted: true, sortOrder: 1, description: "More resume designs to stand out." }),
  plan({ id: "student-pro", audience: "STUDENT", name: "Pro", monthlyPrice: 199, yearlyPrice: 1999, sortOrder: 2, description: "Every resume design we make." }),
  plan({ id: "college-free", audience: "COLLEGE", name: "Free", free: true, active: true, seats: 3, sortOrder: 0, description: "Run placements for your students.", features: ["Students, departments and drives"] }),
  plan({ id: "college-campus", audience: "COLLEGE", name: "Campus", monthlyPrice: 4999, yearlyPrice: 49999, seats: 10, highlighted: true, sortOrder: 1, description: "For a placement team working together." }),
  plan({ id: "college-university", audience: "COLLEGE", name: "University", monthlyPrice: 9999, yearlyPrice: 99999, seats: 30, sortOrder: 2, description: "For several departments or campuses." }),
  plan({ id: "company-free", audience: "COMPANY", name: "Free", free: true, active: true, seats: 3, sortOrder: 0, description: "Post jobs and hire students.", features: ["Jobs, candidates and interviews"] }),
  plan({ id: "company-growth", audience: "COMPANY", name: "Growth", monthlyPrice: 2999, yearlyPrice: 29999, seats: 10, highlighted: true, sortOrder: 1, description: "For a growing hiring team." }),
  plan({ id: "company-business", audience: "COMPANY", name: "Business", monthlyPrice: 7999, yearlyPrice: 79999, seats: 30, sortOrder: 2, description: "For hiring across several teams." }),
];

/** Rupees, whole; nothing or 0 means it isn't sold for that period. */
const price = z.number({ invalid_type_error: "Enter an amount in rupees" }).int("Use whole rupees").min(0, "The price can't be negative").max(10_000_000, "That price is too high").nullish().transform((v) => v || null);
const planFields = z.object({
  audience: z.enum(PLAN_AUDIENCE_IDS),
  name: z.string().trim().min(2, "Give the plan a name").max(40, "Keep the name to 40 characters"),
  description: z.string().trim().max(160, "Keep the description to 160 characters").nullish().transform((v) => v || null),
  monthlyPrice: price,
  yearlyPrice: price,
  /** One a line. */
  features: z.union([z.string(), z.array(z.string())]).transform((v) => [...new Set((typeof v === "string" ? v.split("\n") : v).map((s) => s.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(120, "Keep each line to 120 characters")).max(15, "List up to 15 points")),
  seats: z.number({ invalid_type_error: "Enter a number of seats" }).int("Use a whole number").min(1, "At least 1 seat").max(10_000).nullish().transform((v) => v ?? null),
  highlighted: z.boolean().default(false),
  active: z.boolean().default(false),
  free: z.boolean().default(false),
});
export const planSchema = planFields.superRefine((v, ctx) => {
  if (!v.free && !v.monthlyPrice && !v.yearlyPrice) ctx.addIssue({ code: "custom", path: ["monthlyPrice"], message: "Set a monthly or a yearly price" });
});
export type PlanInput = z.input<typeof planSchema>;

export const BILLING_CYCLES = ["MONTHLY", "YEARLY"] as const satisfies readonly BillingCycle[];
export const planRequestSchema = z.object({ planId: z.string().min(1).max(60), cycle: z.enum(BILLING_CYCLES) });
export type PlanRequestInput = z.input<typeof planRequestSchema>;

export const priceOf = (p: Pick<PlanInfo, "monthlyPrice" | "yearlyPrice">, cycle: BillingCycle) => (cycle === "MONTHLY" ? p.monthlyPrice : p.yearlyPrice);
/** "₹999 / year" */
export const priceLabel = (price: number, cycle: BillingCycle) => `${formatMoney(price)} / ${cycle === "MONTHLY" ? "month" : "year"}`;
/** How much less a year costs than twelve months, in whole percent; 0 when it isn't less. */
export function yearlySaving(p: Pick<PlanInfo, "monthlyPrice" | "yearlyPrice">) {
  if (!p.monthlyPrice || !p.yearlyPrice) return 0;
  return Math.max(0, Math.floor((1 - p.yearlyPrice / (p.monthlyPrice * 12)) * 100));
}

/** The name of an organization's plan: from the list, or one of the older fixed plans. */
export const subscriptionName = (s?: { plan: SubscriptionPlan; planName?: string | null } | null) => s?.planName ?? humanize(s?.plan ?? "FREE");

/** A student's plan counts until its last day, unless it was cancelled. */
export const subscriptionRuns = (s: { status: string; renewsAt: Date | null } | null | undefined, now = new Date()) => !!s && s.status !== "CANCELLED" && (!s.renewsAt || s.renewsAt > now);
