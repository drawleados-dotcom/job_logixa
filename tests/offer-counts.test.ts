import { beforeAll, describe, expect, it } from "vitest";
import { when } from "@/components/app/employer-dashboard";
import type { Actor } from "@/lib/auth/actor";
import { db } from "@/lib/db";
import { companyDashboard, parseRange, recruitmentAnalytics } from "@/lib/services/analytics";
import { applyToJob } from "@/lib/services/applications";
import { createOffer, sendOffer } from "@/lib/services/hiring";
import { createJob } from "@/lib/services/jobs";
import { addUploadedResume } from "@/lib/services/student";
import { future, jobInput, makeAdmin, makeCompany, makeStudent, resetDb } from "./helpers";

describe("Offers sent", () => {
  let company: Actor;
  beforeAll(async () => {
    await resetDb();
    company = await makeCompany(await makeAdmin(), "Nimbus Labs", "hr@nimbus.test");
    const job = await createJob(company, jobInput({ title: "Engineer", questions: [] }), { publish: true });
    // As on the live site: two people hired, one of them without an offer here, and one whose offer is only a draft.
    for (const [name, offer, hired] of [["Asha", "sent", true], ["Bala", null, true], ["Chitra", "draft", false]] as const) {
      const s = await makeStudent(name, `${name}@student.test`.toLowerCase(), { preferredRoles: "Engineer" });
      const resume = await addUploadedResume(s, { key: `resumes/${name}.pdf`, contentType: "application/pdf", size: 1, name: "r.pdf" });
      const app = await applyToJob(s, { jobId: job.id, resumeId: resume.id, answers: {} });
      await db.applicationStageHistory.createMany({ data: (["INTERVIEW_1", "SELECTED"] as const).map((toStage) => ({ applicationId: app.id, toStage, changedById: company.id })) });
      await db.application.update({ where: { id: app.id }, data: { stage: "SELECTED" } });
      if (offer) {
        const o = await createOffer(company, { applicationId: app.id, title: "Engineer", salary: 900_000, joiningDate: future(30) });
        if (offer === "sent") await sendOffer(company, o.id);
      }
      if (hired) await db.application.update({ where: { id: app.id }, data: { stage: "HIRED", hiredAt: new Date() } });
    }
  });
  it("counts only offers really sent, the same everywhere, and no rate passes 100%", async () => {
    const a = await recruitmentAnalytics(company, { range: parseRange({}) });
    expect(a.funnel.hired).toBe(2);
    expect(a.funnel.offered).toBe(1);
    expect(a.funnelChart.find((f) => f.name === "Offers Sent")!.value).toBe(1);
    expect((await companyDashboard(company)).offersSent).toBe(1);
    expect(a.rates.offer).toBe(33.3); // 1 of 3 interviewed
    expect(a.rates.hiring).toBe(100); // the one hired after an offer, of the 1 sent
    for (const [name, rate] of Object.entries(a.rates)) expect(rate, name).toBeLessThanOrEqual(100);
  });
});

describe("Upcoming interviews", () => {
  it("show the year only when it is another one", () => {
    const now = new Date();
    const next = new Date(Date.UTC(now.getUTCFullYear() + 1, 5, 15, 6));
    expect(when(next, 45, "Asia/Kolkata").date).toContain(String(now.getUTCFullYear() + 1));
    expect(when(new Date(Date.UTC(now.getUTCFullYear(), 5, 15, 6)), 45, "Asia/Kolkata").date).not.toMatch(/\d{4}/);
  });
});
