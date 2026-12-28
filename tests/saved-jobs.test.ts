import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { createJob, toggleSaveJob } from "@/lib/services/jobs";
import { listSavedJobs, SAVED_JOBS_PAGE_SIZE } from "@/lib/services/saved-jobs";
import { jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

let company: Actor, priya: Actor, rahul: Actor;
const ids: Record<string, string> = {};

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  company = await makeCompany(admin, "Nimbus Labs", "hr@nimbus.test");
  priya = await makeStudent("Priya Sharma", "priya@student.test");
  rahul = await makeStudent("Rahul Verma", "rahul@student.test");
  for (const title of ["Frontend Engineer", "Data Analyst", "Backend Engineer"])
    ids[title] = (await createJob(company, { ...jobInput({ title }), questions: [] }, { publish: true })).id;
});

describe("Saved Jobs page", () => {
  it("lists only the student's own saved jobs, most recently saved first", async () => {
    await toggleSaveJob(priya, ids["Frontend Engineer"]!);
    await toggleSaveJob(priya, ids["Data Analyst"]!);
    await toggleSaveJob(rahul, ids["Backend Engineer"]!);
    const { total, items } = await listSavedJobs(priya);
    expect(total).toBe(2);
    expect(items.map((i) => i.title)).toEqual(["Data Analyst", "Frontend Engineer"]);
    expect(items[0]).toMatchObject({ company: "Nimbus Labs", open: true });
  });

  it("marks jobs that closed or passed their deadline", async () => {
    await db.job.update({ where: { id: ids["Data Analyst"] }, data: { status: "CLOSED" } });
    await db.job.update({ where: { id: ids["Frontend Engineer"] }, data: { deadline: new Date(Date.now() - 86400_000) } });
    const { items } = await listSavedJobs(priya);
    expect(items.map((i) => i.open)).toEqual([false, false]);
  });

  it("drops a job once it is unsaved", async () => {
    await toggleSaveJob(priya, ids["Data Analyst"]!);
    const { total, items } = await listSavedJobs(priya);
    expect(total).toBe(1);
    expect(items.map((i) => i.title)).toEqual(["Frontend Engineer"]);
  });

  it("pages through the saved jobs and keeps the page in range", async () => {
    const more = await Promise.all(Array.from({ length: SAVED_JOBS_PAGE_SIZE }, (_, i) =>
      createJob(company, { ...jobInput({ title: `Role ${i}` }), questions: [] }, { publish: true })));
    for (const job of more) await toggleSaveJob(rahul, job.id);
    const first = await listSavedJobs(rahul);
    expect(first.total).toBe(SAVED_JOBS_PAGE_SIZE + 1);
    expect(first.items).toHaveLength(SAVED_JOBS_PAGE_SIZE);
    const second = await listSavedJobs(rahul, { page: 2 });
    expect(second.items.map((i) => i.title)).toEqual(["Backend Engineer"]);
    expect((await listSavedJobs(rahul, { page: 99 })).page).toBe(2);
    expect((await listSavedJobs(rahul, { page: -3 })).page).toBe(1);
  });

  it("is for students only", async () => {
    await expect(listSavedJobs(company)).rejects.toThrow();
  });
});
