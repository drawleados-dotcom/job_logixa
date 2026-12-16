/** What the public profile (/p/…) works out from a student's data. Safe for the browser. */

export const ACTIVITY_KINDS = [
  { id: "project", label: "Projects" },
  { id: "certificate", label: "Certificates" },
  { id: "experience", label: "Experience" },
  { id: "achievement", label: "Achievements" },
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]["id"];
/** One dated thing the student did; `day` is yyyy-mm-dd. */
export type ProfileActivity = { day: string; kind: ActivityKind };

/** The calendar day in India, where the dates students enter and the platform's own are read. */
export const dayOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** The dated things in a public profile. Job applications are never part of it: those are private. */
export function profileActivity(p: {
  projects: { createdAt: Date }[]; certifications: { issuedOn: Date | null }[]; achievements: { date: Date | null }[];
  experiences: { startDate: Date | null }[]; internships: { updates: { createdAt: Date }[] }[]; eventRegs: { certificateIssuedAt: Date | null }[];
}, today: string): ProfileActivity[] {
  const of = (kind: ActivityKind, dates: (Date | null)[]) => dates.flatMap((d) => (d ? [{ kind, day: dayOf(d) }] : []));
  return [
    ...of("project", p.projects.map((x) => x.createdAt)),
    ...of("certificate", [...p.certifications.map((x) => x.issuedOn), ...p.eventRegs.map((x) => x.certificateIssuedAt)]),
    ...of("experience", [...p.experiences.map((x) => x.startDate), ...p.internships.flatMap((x) => x.updates.map((u) => u.createdAt))]),
    ...of("achievement", p.achievements.map((x) => x.date)),
  ].filter((a) => a.day <= today).sort((a, b) => a.day.localeCompare(b.day));
}

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** One year as a calendar: weeks from Monday to Sunday (null outside the year), how much happened each day, and totals. */
export function activityYear(activity: ProfileActivity[], year: number, kind: ActivityKind | "all" = "all") {
  const counts = new Map<string, number>();
  for (const a of activity) if (a.day.startsWith(`${year}-`) && (kind === "all" || a.kind === kind)) counts.set(a.day, (counts.get(a.day) ?? 0) + 1);
  const first = Date.UTC(year, 0, 1), last = Date.UTC(year, 11, 31);
  const weeks: ({ day: string; count: number } | null)[][] = [];
  let streak = 0, bestStreak = 0;
  for (let t = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY; t <= last; t += 7 * DAY) {
    weeks.push(Array.from({ length: 7 }, (_, i) => {
      const d = t + i * DAY;
      if (d < first || d > last) return null;
      const day = iso(d), count = counts.get(day) ?? 0;
      streak = count ? streak + 1 : 0;
      bestStreak = Math.max(bestStreak, streak);
      return { day, count };
    }));
  }
  return { weeks, total: [...counts.values()].reduce((a, b) => a + b, 0), activeDays: counts.size, bestStreak };
}

/** The years that can be picked: this one, and every year something happened in. Latest first. */
export const activityYears = (activity: ProfileActivity[], today: string) =>
  [...new Set([Number(today.slice(0, 4)), ...activity.map((a) => Number(a.day.slice(0, 4)))])].sort((a, b) => b - a);
