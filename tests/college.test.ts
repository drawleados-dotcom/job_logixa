import { beforeAll, describe, expect, it } from "vitest";
import { dayKey } from "@/lib/calendar-days";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { acceptAccountInvite, loginWithPassword } from "@/lib/auth/service";
import { importStudents, parseStudentFile, reviewCollegeLink } from "@/lib/services/college";
import { createDrive, inviteCompanyToDrive, registerForDrive, respondToDriveInvite, setDriveStatus } from "@/lib/services/drives";
import { createJob } from "@/lib/services/jobs";
import { applyToJob, moveStage } from "@/lib/services/applications";
import { createOffer, hireCandidate, respondToOffer, sendOffer } from "@/lib/services/hiring";
import { addInternshipUpdate, completeInternship, listInternshipOpportunities, setInternshipStatus, shareInternship } from "@/lib/services/internships";
import { addUploadedResume, getPublicPortfolio, updatePortfolioSettings } from "@/lib/services/student";
import { collegeAnalytics, collegeDashboard } from "@/lib/services/analytics";
import { sha256 } from "@/lib/crypto";
import { actor, future, jobInput, makeAdmin, makeCollege, makeCompany, makeStudent, resetDb } from "./helpers";

let admin: Actor, college: Actor, company: Actor;
let cse: string, me: string;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  college = await makeCollege(admin, "Anna Tech University", "tpo@atu.test");
  company = await makeCompany(admin, "Orbit Systems", "hr@orbit.test");
  cse = (await db.department.findFirstOrThrow({ where: { orgId: college.org!.id, code: "CSE" } })).id;
  me = (await db.department.findFirstOrThrow({ where: { orgId: college.org!.id, code: "ME" } })).id;
});

describe("11. College student import", () => {
  it("imports a CSV, reports bad rows, and invited students can activate", async () => {
    const csv = [
      "Name,Email,Department,Roll Number,Graduation Year,CGPA,Backlogs",
      "Divya K,divya@atu.test,CSE,CS001,2026,8.9,0",
      "Arun P,arun@atu.test,ME,ME001,2026,7.1,1",
      "Bad Dept,bad@atu.test,XYZ,X1,2026,7,0",
      "No Email,,CSE,CS009,2026,7,0",
    ].join("\n");
    const rows = await parseStudentFile(Buffer.from(csv), "students.csv");
    const res = await importStudents(college, rows, { sendInvites: true });
    expect(res.created).toBe(2);
    expect(res.failed.map((f) => f.row)).toEqual([4, 5]);
    expect(res.failed[0]!.error).toMatch(/Unknown department/);

    const divya = await db.user.findUniqueOrThrow({ where: { email: "divya@atu.test" }, include: { studentProfile: true } });
    expect(divya.status).toBe("INVITED");
    expect(divya.studentProfile!.collegeLinkStatus).toBe("VERIFIED");
    expect(divya.studentProfile!.departmentId).toBe(cse);
    expect(Number(divya.studentProfile!.cgpa)).toBe(8.9);

    // Activate via the invite token (we read it the same way the email link would carry it)
    const t = await db.verificationToken.findFirstOrThrow({ where: { userId: divya.id, type: "ACCOUNT_INVITE" } });
    const raw = "known-raw-token-for-test-0001";
    await db.verificationToken.update({ where: { id: t.id }, data: { tokenHash: sha256(raw) } });
    await acceptAccountInvite(raw, "Divya Krishnan", "Divya@1234");
    await expect(loginWithPassword("divya@atu.test", "Divya@1234")).resolves.toBeTruthy();
  });

  it("self-registered students linking to the college need verification", async () => {
    const s = await makeStudent("Self Joiner", "self@atu.test", { collegeId: college.org!.id, departmentId: cse, graduationYear: 2026, cgpa: 8 });
    const p = await db.studentProfile.findUniqueOrThrow({ where: { id: s.studentId! } });
    expect(p.collegeLinkStatus).toBe("PENDING");
    await reviewCollegeLink(college, s.studentId!, true);
    expect((await db.studentProfile.findUniqueOrThrow({ where: { id: s.studentId! } })).collegeLinkStatus).toBe("VERIFIED");
  });
});

describe("Workflow B – 12. placement drive registration through to placement", () => {
  it("runs a drive end-to-end and updates placement records and analytics", async () => {
    const drive = await createDrive(college, { title: "Campus Hiring 2026", driveDate: future(10), registrationDeadline: future(5), graduationYears: "2026", minCgpa: 7.5, departmentIds: [cse] });
    const published = await setDriveStatus(college, drive.id, "PUBLISHED");
    expect(published.notified).toBe(2); // Divya (CSE, 8.9) + Self Joiner (CSE, 8.0); Arun is ME

    await inviteCompanyToDrive(college, drive.id, company.org!.id, "Join us!");
    const dc = await db.driveCompany.findFirstOrThrow({ where: { driveId: drive.id } });
    await expect(createJob(company, jobInput({ title: "Graduate Engineer", driveId: drive.id, questions: [] }))).rejects.toThrow(/not accepted/);
    await respondToDriveInvite(company, dc.id, true);
    const job = await createJob(company, jobInput({ title: "Graduate Engineer", driveId: drive.id, questions: [] }), { publish: true });
    expect(job.collegeRestriction).toBe("SELECTED_COLLEGES");

    const divya = await actor((await db.user.findUniqueOrThrow({ where: { email: "divya@atu.test" } })).id);
    const arun = await actor((await db.user.findUniqueOrThrow({ where: { email: "arun@atu.test" } })).id);
    await expect(registerForDrive(arun, drive.id)).rejects.toThrow(/department is not included/);
    const resume = await addUploadedResume(divya, { key: "resumes/divya.pdf", contentType: "application/pdf", size: 10, name: "d.pdf" });
    await expect(applyToJob(divya, { jobId: job.id, resumeId: resume.id, answers: {} })).rejects.toThrow(/Register for the placement drive/);
    // Open until the end of the deadline's day in India, like a job; closed the day after.
    const closesOn = (daysAgo: number) => db.placementDrive.update({ where: { id: drive.id }, data: { registrationDeadline: new Date(+new Date(dayKey(new Date())) - daysAgo * 86400_000) } });
    await closesOn(1);
    await expect(registerForDrive(divya, drive.id)).rejects.toThrow(/deadline has passed/);
    await closesOn(0);
    await registerForDrive(divya, drive.id);
    const app = await applyToJob(divya, { jobId: job.id, resumeId: resume.id, answers: {} });
    expect(app.source).toBe("CAMPUS_DRIVE");
    expect(app.driveId).toBe(drive.id);

    for (const s of ["SCREENING", "SHORTLISTED", "SELECTED"] as const) await moveStage(company, app.id, s);
    const offer = await createOffer(company, { applicationId: app.id, title: "Graduate Engineer", salary: 900000, joiningDate: future(60) });
    await sendOffer(company, offer.id);
    await respondToOffer(divya, offer.id, true);
    await hireCandidate(company, app.id);

    const p = await db.studentProfile.findUniqueOrThrow({ where: { id: divya.studentId! } });
    expect(p.placementStatus).toBe("PLACED");
    const dash = await collegeDashboard(college);
    expect(dash.placed).toBe(1);
    const an = await collegeAnalytics(college);
    expect(an.highestPackage).toBe(900000);
    expect(an.companies).toEqual([{ name: "Orbit Systems", hires: 1 }]);
    expect(an.byDepartment.find((d) => d.name === "CSE")!.placed).toBe(1);
  });
});

describe("Workflow C – 13. internship application and completion", () => {
  it("company internship → college shares → student applies → hired → approved → completed with certificate", async () => {
    const job = await createJob(company, jobInput({ title: "Summer Intern", employmentType: "INTERNSHIP", durationMonths: 2, stipend: 25000, salaryMin: undefined, salaryMax: undefined, questions: [] }), { publish: true });
    const opps = await listInternshipOpportunities(college);
    expect(opps.map((o) => o.id)).toContain(job.id);
    const shared = await shareInternship(college, job.id, "Great for 3rd years");
    expect(shared.notified).toBeGreaterThan(0);

    const self = await actor((await db.user.findUniqueOrThrow({ where: { email: "self@atu.test" } })).id);
    const resume = await addUploadedResume(self, { key: "resumes/self.pdf", contentType: "application/pdf", size: 10, name: "s.pdf" });
    const app = await applyToJob(self, { jobId: job.id, resumeId: resume.id, answers: {} });
    expect(app.source).toBe("COLLEGE_SHARE");

    await moveStage(company, app.id, "SELECTED");
    const offer = await createOffer(company, { applicationId: app.id, title: "Summer Intern", salary: 25000, joiningDate: future(7) });
    await sendOffer(company, offer.id);
    await respondToOffer(self, offer.id, true);
    await hireCandidate(company, app.id);

    const internship = await db.internshipPlacement.findFirstOrThrow({ where: { applicationId: app.id } });
    expect(internship.status).toBe("PENDING_APPROVAL");
    expect(internship.collegeId).toBe(college.org!.id);
    expect((await db.studentProfile.findUniqueOrThrow({ where: { id: self.studentId! } })).placementStatus).toBe("UNPLACED"); // internships don't count as placement

    await expect(setInternshipStatus(company, internship.id, "APPROVED")).rejects.toThrow(/Only the student's college/);
    await setInternshipStatus(college, internship.id, "APPROVED");
    await addInternshipUpdate(company, internship.id, { kind: "MENTOR_FEEDBACK", body: "Excellent first sprint", progress: 50, rating: 5 });
    expect((await db.internshipPlacement.findUniqueOrThrow({ where: { id: internship.id } })).status).toBe("ONGOING");
    await expect(addInternshipUpdate(self, internship.id, { kind: "MENTOR_FEEDBACK", body: "I am great" })).rejects.toThrow(/host company/);

    await completeInternship(company, internship.id);
    const done = await db.internshipPlacement.findUniqueOrThrow({ where: { id: internship.id } });
    expect(done.status).toBe("COMPLETED");
    expect(done.certificateKey).toMatch(/certificates\/internships/);

    await updatePortfolioSettings(self, { published: true, slug: "self-joiner" });
    const portfolio = await getPublicPortfolio("self-joiner");
    expect(portfolio!.internships).toHaveLength(1);
    expect(portfolio!.experiences.some((e) => e.title.includes("Summer Intern"))).toBe(true);
  });
});
