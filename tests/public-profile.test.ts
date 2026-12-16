import { describe, expect, it } from "vitest";
import { activityYear, activityYears, dayOf, profileActivity } from "@/lib/public-profile";

const d = (s: string) => new Date(s);
const none = { projects: [], certifications: [], achievements: [], experiences: [], internships: [], eventRegs: [] };

describe("Public profile activity", () => {
  it("reads days in India and leaves out undated and future things", () => {
    expect(dayOf(d("2026-03-01T20:00:00Z"))).toBe("2026-03-02");
    const a = profileActivity({
      ...none,
      projects: [{ createdAt: d("2026-03-02T05:00:00Z") }],
      certifications: [{ issuedOn: d("2025-06-10T00:00:00Z") }, { issuedOn: null }],
      experiences: [{ startDate: d("2027-01-04T00:00:00Z") }],
      internships: [{ updates: [{ createdAt: d("2026-03-03T05:00:00Z") }] }],
    }, "2026-12-16");
    expect(a).toEqual([{ kind: "certificate", day: "2025-06-10" }, { kind: "project", day: "2026-03-02" }, { kind: "experience", day: "2026-03-03" }]);
    expect(activityYears(a, "2026-12-16")).toEqual([2026, 2025]);
  });

  it("lays a year out from Monday to Sunday, with every day once", () => {
    const { weeks } = activityYear([], 2026);
    expect(weeks).toHaveLength(53);
    expect(weeks[0]!.map((x) => x?.day ?? null)).toEqual([null, null, null, "2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"]);
    for (const [year, days] of [[2026, 365], [2028, 366]] as const) expect(new Set(activityYear([], year).weeks.flat().filter(Boolean).map((x) => x!.day)).size).toBe(days);
  });

  it("counts updates, active days and the longest run of days, for one kind or all", () => {
    const a = [
      { day: "2026-03-01", kind: "project" }, { day: "2026-03-02", kind: "project" }, { day: "2026-03-02", kind: "certificate" }, { day: "2026-03-03", kind: "project" },
      { day: "2026-05-09", kind: "project" }, { day: "2025-03-04", kind: "project" },
    ] as const;
    expect(activityYear([...a], 2026)).toMatchObject({ total: 5, activeDays: 4, bestStreak: 3 });
    expect(activityYear([...a], 2026, "certificate")).toMatchObject({ total: 1, activeDays: 1, bestStreak: 1 });
    expect(activityYear([...a], 2024)).toMatchObject({ total: 0, activeDays: 0, bestStreak: 0 });
  });
});
