import { beforeAll, describe, expect, it } from "vitest";
import { safeNext } from "@/lib/redirects";
import { createJob } from "@/lib/services/jobs";
import { searchPublicJobs } from "@/lib/services/public-jobs";
import { jobInput, makeAdmin, makeCollege, makeCompany, resetDb } from "./helpers";

describe("post-login redirect guard", () => {
  it("only allows relative paths inside the user's own portal", () => {
    expect(safeNext("/student/jobs/abc?apply=1", "STUDENT")).toBe("/student/jobs/abc?apply=1");
    expect(safeNext("/student", "STUDENT")).toBe("/student");
    expect(safeNext("/company/jobs", "STUDENT")).toBeNull();
    expect(safeNext("//evil.com", "STUDENT")).toBeNull();
    expect(safeNext("https://evil.com/student", "STUDENT")).toBeNull();
    expect(safeNext("/\\evil.com", "STUDENT")).toBeNull();
    expect(safeNext("/studentx", "STUDENT")).toBeNull();
    expect(safeNext(undefined, "STUDENT")).toBeNull();
  });
});

describe("public job board", () => {
  let open: string, campusOnly: string, draft: string;
  beforeAll(async () => {
    await resetDb();
    const admin = await makeAdmin();
    const company = await makeCompany(admin, "Open Co", "hr@open.test");
    const college = await makeCollege(admin, "Some College", "tpo@some.test");
    open = (await createJob(company, jobInput({ title: "Open Role", questions: [] }), { publish: true })).id;
    campusOnly = (await createJob(company, jobInput({ title: "Campus Role", collegeRestriction: "SELECTED_COLLEGES", allowedCollegeIds: [college.org!.id], questions: [] }), { publish: true })).id;
    draft = (await createJob(company, jobInput({ title: "Draft Role", questions: [] }))).id;
    const pending = await makeCompany(admin, "Unverified Co", "hr@unv.test", false);
    await createJob(pending, jobInput({ title: "Unverified Role", questions: [] }));
  });

  it("shows only published, open-to-all jobs from verified companies", async () => {
    const res = await searchPublicJobs({});
    expect(res.items.map((j) => j.title)).toEqual(["Open Role"]);
  });

  it("filters by the industry sector of the company", async () => {
    expect((await searchPublicJobs({ sector: "it" })).total).toBe(1);
    expect((await searchPublicJobs({ sector: "pharma" })).total).toBe(0);
    expect((await searchPublicJobs({ sector: "unknown" })).total).toBe(1);
  });

  it("filters by keyword and work mode, and never exposes private org fields", async () => {
    expect((await searchPublicJobs({ q: "Open" })).total).toBe(1);
    expect((await searchPublicJobs({ mode: "REMOTE" })).total).toBe(0);
    const [j] = (await searchPublicJobs({})).items;
    expect(Object.keys(j!.org).sort()).toEqual(["city", "companySize", "description", "industry", "name", "slug", "website"]);
  });
});
