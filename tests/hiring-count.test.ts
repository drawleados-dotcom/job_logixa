import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createJob, setJobStatus } from "@/lib/services/jobs";
import { hiringCompanyCount } from "@/lib/services/landing";
import { jobInput, makeAdmin, makeCompany, resetDb } from "./helpers";

beforeAll(async () => {
  await resetDb();
  const admin = await makeAdmin();
  // Counted: a verified company with an open job, even with a second job that is closed.
  const hiring = await makeCompany(admin, "Hiring Labs", "hr@hiring.test");
  const open = await createJob(hiring, jobInput({ questions: [] }), { publish: true });
  const closed = await createJob(hiring, jobInput({ title: "Backend Engineer", questions: [] }), { publish: true });
  await setJobStatus(hiring, closed.id, "CLOSED");
  expect((await db.job.findUniqueOrThrow({ where: { id: open.id } })).status).toBe("PUBLISHED");
  // Not counted: only a draft; only a closed job; a job past its deadline; no jobs at all.
  await createJob(await makeCompany(admin, "Draft Co", "hr@draft.test"), jobInput({ questions: [] }));
  const shut = await makeCompany(admin, "Shut Co", "hr@shut.test");
  await setJobStatus(shut, (await createJob(shut, jobInput({ questions: [] }), { publish: true })).id, "CLOSED");
  const late = await makeCompany(admin, "Late Co", "hr@late.test");
  const old = await createJob(late, jobInput({ questions: [] }), { publish: true });
  await db.job.update({ where: { id: old.id }, data: { deadline: new Date(Date.now() - 86400_000) } });
  await makeCompany(admin, "Quiet Co", "hr@quiet.test");
});

describe("home page hiring count", () => {
  it("counts only verified companies with at least one open job", async () => {
    expect(await hiringCompanyCount()).toBe(1);
  });
});
