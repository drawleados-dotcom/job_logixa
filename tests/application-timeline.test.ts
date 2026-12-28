import { describe, expect, it } from "vitest";
import { timeline } from "@/app/student/applications/[id]/timeline";

const day = (n: number) => new Date(Date.UTC(2026, 0, n));
const future = new Date(Date.now() + 86400_000);
const run = (over: Partial<Parameters<typeof timeline>[0]>) => timeline({ history: [{ createdAt: day(1), label: "Application submitted" }], stage: "APPLIED", appliedAt: day(1), interviews: [], hiringStages: [], ...over }).map((s) => `${s.state}: ${s.label}`);

describe("Application timeline", () => {
  it("shows the steps so far, the current one and what is to come", () => {
    expect(run({})).toEqual(["current: Application submitted", "pending: Interview", "pending: Final decision"]);
    expect(run({ history: [{ createdAt: day(1), label: "Application submitted" }, { createdAt: day(2), label: "Shortlisted" }], stage: "SHORTLISTED", hiringStages: ["Aptitude test", "HR"] }))
      .toEqual(["done: Application submitted", "current: Shortlisted", "pending: Assessment", "pending: Interview", "pending: Final decision"]);
  });
  it("adds an interview the stage history doesn't have", () => {
    const history = [{ createdAt: day(1), label: "Application submitted" }, { createdAt: day(2), label: "Assessment" }];
    expect(run({ history, stage: "INTERVIEW_SCHEDULED", interviews: [{ scheduledAt: future, createdAt: day(3), status: "SCHEDULED" }] }))
      .toEqual(["done: Application submitted", "done: Assessment", "current: Interview scheduled", "pending: Final decision"]);
    const done = timeline({ history: [...history, { createdAt: day(3), label: "Interview scheduled" }], stage: "INTERVIEW_COMPLETED", appliedAt: day(1), interviews: [{ scheduledAt: day(5), createdAt: day(3), status: "COMPLETED" }], hiringStages: [] });
    expect(done[3]).toEqual({ label: "Interview completed", at: day(5), state: "current" });
  });
  it("ends when the application is closed, and works without a history", () => {
    expect(run({ history: [{ createdAt: day(1), label: "Application submitted" }, { createdAt: day(2), label: "Not selected" }], stage: "REJECTED" })).toEqual(["done: Application submitted", "closed: Not selected"]);
    expect(run({ history: [] })[0]).toBe("current: Application submitted");
  });
});
