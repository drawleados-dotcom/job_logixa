import { describe, expect, it } from "vitest";
import { z } from "zod";
import { toActionError } from "@/lib/action";
import { interviewSchema, offerSchema } from "@/lib/validation/hiring";
import { taskSchema } from "@/lib/validation/task";
import { jobSchema } from "@/lib/validation/job";
import { companyProfileSchema } from "@/lib/validation/org";
import { followingNumbers } from "@/lib/utils";
import { future } from "./helpers";

const errors = (schema: z.ZodTypeAny, value: unknown) => {
  const r = schema.safeParse(value);
  return r.success ? {} : (r.error.flatten().fieldErrors as Record<string, string[]>);
};
const interview = { applicationId: "a1", round: "ROUND_1", mode: "PHONE", durationMinutes: 45, scheduledAt: future(2), panelistIds: [] };

describe("What forms say when something is missing", () => {
  it("asks for the candidate when none is chosen", () => {
    expect(errors(interviewSchema, { ...interview, applicationId: "" }).applicationId).toEqual(["Select a candidate"]);
    expect(errors(offerSchema, { applicationId: "" }).applicationId).toEqual(["Select a candidate"]);
  });
  it("never shows the validator's own wording", () => {
    const empty = [interviewSchema, offerSchema, taskSchema, jobSchema, companyProfileSchema].flatMap((s) => [
      ...Object.values(errors(s, {})), ...Object.values(errors(s, { title: "", name: "", applicationId: "", description: "", salary: "", officialEmail: "x" })),
    ]).flat();
    expect(empty.length).toBeGreaterThan(10);
    expect(empty.filter((m) => /must contain|^Required$|^Invalid|Expected|received/i.test(m))).toEqual([]);
  });
  it("says it in plain words for each kind of rule, and keeps a schema's own message", () => {
    const m = (s: z.ZodTypeAny, v: unknown) => s.safeParse(v).error!.issues[0]!.message;
    expect(m(z.string().min(1), "")).toBe("Fill in this field");
    expect(m(z.string().min(3), "a")).toBe("Enter at least 3 characters");
    expect(m(z.string().max(1), "ab")).toBe("Use 1 character or fewer");
    expect(m(z.number().max(10), 11)).toBe("Enter 10 or less");
    expect(m(z.coerce.date(), "x")).toBe("Enter a valid date");
    expect(m(z.string().min(1, "Choose who does it"), "")).toBe("Choose who does it");
  });
  it("sends the same words from the server", () => {
    expect(toActionError(z.object({ a: z.string().min(2) }).safeParse({ a: "" }).error).error).toBe("Enter at least 2 characters");
  });
});

describe("Interview time zone", () => {
  it("saves India under its one current name", () => {
    const zone = (timezone?: string) => (interviewSchema.parse({ ...interview, timezone }) as { timezone: string }).timezone;
    expect([zone(), zone("Asia/Calcutta"), zone("Asia/Kolkata"), zone("Europe/London")]).toEqual(["Asia/Kolkata", "Asia/Kolkata", "Asia/Kolkata", "Europe/London"]);
  });
});

describe("Requisition ID hint", () => {
  it("continues from the next number", () => {
    expect(followingNumbers("DD-2026-018")).toEqual(["019", "020"]);
    expect(followingNumbers("DD-2026-001")).toEqual(["002", "003"]);
    expect(followingNumbers("DD-2026-998")).toEqual(["999", "1000"]);
  });
});
