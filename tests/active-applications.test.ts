import { describe, expect, it } from "vitest";
import { ApplicationStage } from "@prisma/client";
import { ACTIVE_STAGES, isActiveStudentStage, toStudentStage } from "@/lib/constants";

describe("active applications", () => {
  // The dashboard counts by the employer's stage, the tracker's tab by the student's: they must show the same number.
  it.each(Object.values(ApplicationStage))("the tracker and the dashboard agree on %s", (stage) => {
    for (const upcoming of [true, false]) expect(isActiveStudentStage(toStudentStage(stage, upcoming))).toBe(ACTIVE_STAGES.includes(stage));
  });
  it("leaves out saved jobs", () => expect(isActiveStudentStage("SAVED")).toBe(false));
});
