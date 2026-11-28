/**
 * Demo seed for development & manual testing.
 * Uses the real service layer so stage history, notifications, activity and analytics
 * are all consistent. Run: `npm run db:seed` (refuses to run on a non-empty DB unless SEED_FORCE=1).
 *
 * All demo accounts use the password:  Password123
 */
import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth/password";
import { loadActor, type Actor } from "../src/lib/auth/actor";
import { portfolioSlug } from "../src/lib/auth/service";
import { storage } from "../src/lib/storage";
import { generateResumePdf } from "../src/lib/pdf";
import { createJob } from "../src/lib/services/jobs";
import { applyToJob, moveStage, addCandidateNote, assignApplication, setApplicationTags, rateApplication } from "../src/lib/services/applications";
import { scheduleInterview, submitFeedback, createOffer, sendOffer, respondToOffer, hireCandidate } from "../src/lib/services/hiring";
import { createDrive, setDriveStatus, inviteCompanyToDrive, respondToDriveInvite, registerForDrive, addScheduleItem } from "../src/lib/services/drives";
import { shareInternship, setInternshipStatus, addInternshipUpdate } from "../src/lib/services/internships";
import { upsertPartnership } from "../src/lib/services/partnerships";
import { upsertEvent, setEventStatus, addSpeaker, registerForEvent } from "../src/lib/services/events";
import { upsertSection } from "../src/lib/services/student";

const PASSWORD = "Password123";
const days = (n: number) => new Date(Date.now() + n * 86400_000);

async function actor(id: string) { return (await loadActor(id)) as Actor; }

async function main() {
  const existing = await db.user.count();
  if (existing && process.env.SEED_FORCE !== "1") {
    console.log(`Database already has ${existing} users – skipping seed. Set SEED_FORCE=1 to wipe and reseed (DESTROYS ALL DATA).`);
    return;
  }
  if (existing) {
    const tables = await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`;
    await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  }
  const hash = await hashPassword(PASSWORD);
  const now = new Date();

  // ── Super admin
  await db.user.create({ data: { email: "admin@jobos.dev", name: "Platform Admin", role: "SUPER_ADMIN", passwordHash: hash, emailVerifiedAt: now, onboardedAt: now } });

  // ── Organizations
  async function org(type: "COMPANY" | "COLLEGE", name: string, email: string, ownerName: string, extra: Record<string, unknown>, status: "VERIFIED" | "PENDING" = "VERIFIED") {
    const o = await db.organization.create({
      data: { type, name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), status, verifiedAt: status === "VERIFIED" ? now : null, officialEmail: email, country: "India", subscription: { create: { plan: type === "COMPANY" ? "PROFESSIONAL" : "STARTER", seats: 10 } }, ...extra },
    });
    const u = await db.user.create({ data: { email, name: ownerName, role: type, passwordHash: hash, emailVerifiedAt: now, onboardedAt: now, memberships: { create: { orgId: o.id, role: "OWNER" } } } });
    return { org: o, owner: u };
  }
  const nimbus = await org("COMPANY", "Nimbus Labs", "hr@nimbus.dev", "Ritika Menon", { industry: "Software", companySize: "201-1000", city: "Bengaluru", website: "https://nimbus.example.com", description: "Cloud developer tools used by 2M engineers.", hrContactName: "Ritika Menon", hrContactEmail: "hr@nimbus.dev" });
  const orbit = await org("COMPANY", "Orbit Fintech", "talent@orbit.dev", "Sameer Kapoor", { industry: "Fintech", companySize: "51-200", city: "Mumbai", description: "Payments infrastructure for Indian SMEs.", hrContactName: "Sameer Kapoor", hrContactEmail: "talent@orbit.dev" });
  await org("COMPANY", "Pending Robotics", "hello@pendingrobotics.dev", "Tara Iyer", { industry: "Manufacturing", companySize: "11-50", city: "Pune", description: "Warehouse robotics startup awaiting verification." }, "PENDING");
  const atu = await org("COLLEGE", "Anna Tech University", "placements@atu.dev", "Dr. Kavitha Raman", { city: "Chennai", accreditation: "NAAC A++", placementOfficer: "Dr. Kavitha Raman", placementEmail: "placements@atu.dev", establishedYear: 1978 });
  const vit = await org("COLLEGE", "Vidya Institute of Technology", "tpo@vit.dev", "Prof. Arjun Nair", { city: "Coimbatore", accreditation: "NBA", placementOfficer: "Prof. Arjun Nair", placementEmail: "tpo@vit.dev" });

  // Team members
  const recruiter = await db.user.create({ data: { email: "recruiter@nimbus.dev", name: "Aman Gupta", role: "COMPANY", passwordHash: hash, emailVerifiedAt: now, onboardedAt: now, memberships: { create: { orgId: nimbus.org.id, role: "RECRUITER" } } } });
  const interviewer = await db.user.create({ data: { email: "interviewer@nimbus.dev", name: "Neha Joshi", role: "COMPANY", passwordHash: hash, emailVerifiedAt: now, onboardedAt: now, memberships: { create: { orgId: nimbus.org.id, role: "INTERVIEWER" } } } });

  // ── College structure
  const depts: Record<string, string> = {};
  for (const [name, code, head] of [["Computer Science & Engineering", "CSE", "Dr. S. Prakash"], ["Electronics & Communication", "ECE", "Dr. L. Mary"], ["Mechanical Engineering", "ME", "Dr. R. Kumar"]] as const) {
    const d = await db.department.create({ data: { orgId: atu.org.id, name, code, headName: head } });
    depts[code] = d.id;
    await db.course.create({ data: { departmentId: d.id, name: `B.E. ${name}`, degree: "B.E.", durationYears: 4 } });
  }
  const vitCse = await db.department.create({ data: { orgId: vit.org.id, name: "Computer Science", code: "CS" } });
  await db.academicYear.createMany({ data: [
    { orgId: atu.org.id, label: "2025-26", startDate: new Date("2025-07-01"), endDate: new Date("2026-06-30"), isCurrent: true },
    { orgId: atu.org.id, label: "2024-25", startDate: new Date("2024-07-01"), endDate: new Date("2025-06-30") },
  ] });

  // ── Students
  const studentData = [
    ["Priya Sharma", "priya@student.dev", "CSE", 8.9, ["React", "TypeScript", "Node.js", "SQL"], "Frontend Engineer"],
    ["Rahul Verma", "rahul@student.dev", "CSE", 8.1, ["Python", "Django", "SQL", "AWS"], "Backend Engineer"],
    ["Ananya Iyer", "ananya@student.dev", "CSE", 9.2, ["Python", "Machine Learning", "SQL", "Pandas"], "Data Scientist"],
    ["Karthik Subramanian", "karthik@student.dev", "ECE", 7.6, ["Embedded C", "IoT", "Python"], "Embedded Engineer"],
    ["Meera Krishnan", "meera@student.dev", "CSE", 7.9, ["Java", "Spring", "React"], "Full Stack Developer"],
    ["Vikram Singh", "vikram@student.dev", "ME", 7.2, ["AutoCAD", "SolidWorks", "Python"], "Design Engineer"],
    ["Divya Rao", "divya@student.dev", "ECE", 8.4, ["VLSI", "Verilog", "Python"], "Hardware Engineer"],
    ["Arjun Patel", "arjun@student.dev", "CSE", 6.8, ["JavaScript", "HTML", "CSS"], "Web Developer"],
  ] as const;
  const students: Actor[] = [];
  for (const [name, email, dept, cgpa, skills, role] of studentData) {
    const u = await db.user.create({
      data: {
        email, name, role: "STUDENT", passwordHash: hash, emailVerifiedAt: now, onboardedAt: now,
        studentProfile: { create: {
          headline: `Final-year ${dept} student · ${role}`, bio: `Passionate about ${skills[0]} and building real products.`, city: "Chennai", country: "India", phone: "+91 90000 00000",
          collegeId: atu.org.id, collegeLinkStatus: "VERIFIED", departmentId: depts[dept], rollNumber: `${dept}${Math.floor(Math.random() * 900 + 100)}`,
          enrollmentYear: 2022, graduationYear: 2026, cgpa, skills: [...skills], preferredRoles: [role], preferredLocations: ["Bengaluru", "Chennai", "Remote"],
          expectedSalaryMin: 600000, expectedSalaryMax: 1400000, portfolioSlug: await portfolioSlug(name), portfolioPublished: email.startsWith("priya"),
        } },
      },
    });
    students.push(await actor(u.id));
  }
  // Independent student (no college) + pending link + VIT student
  const indie = await db.user.create({ data: { email: "sam@student.dev", name: "Sam Thomas", role: "STUDENT", passwordHash: hash, emailVerifiedAt: now, onboardedAt: now, studentProfile: { create: { headline: "Self-taught developer", skills: ["Go", "Docker", "Kubernetes"], preferredRoles: ["DevOps Engineer"], totalExperienceYears: 1, portfolioSlug: "sam-thomas", city: "Hyderabad", country: "India" } } } });
  await db.user.create({ data: { email: "pending@student.dev", name: "Nikhil Das", role: "STUDENT", passwordHash: hash, emailVerifiedAt: now, onboardedAt: now, studentProfile: { create: { headline: "2nd-year CSE", collegeId: atu.org.id, collegeLinkStatus: "PENDING", departmentId: depts.CSE, graduationYear: 2028, cgpa: 8.0, skills: ["C++"], portfolioSlug: "nikhil-das" } } } });
  await db.user.create({ data: { email: "lakshmi@student.dev", name: "Lakshmi Menon", role: "STUDENT", passwordHash: hash, emailVerifiedAt: now, onboardedAt: now, studentProfile: { create: { headline: "CS @ VIT", collegeId: vit.org.id, collegeLinkStatus: "VERIFIED", departmentId: vitCse.id, graduationYear: 2026, cgpa: 8.6, skills: ["React", "Python"], portfolioSlug: "lakshmi-menon" } } } });
  students.push(await actor(indie.id));

  // Profile sections + generated resume PDFs for every student
  const resumeOf: Record<string, string> = {};
  for (const s of students) {
    const p = await db.studentProfile.findUniqueOrThrow({ where: { id: s.studentId! }, include: { department: true } });
    await upsertSection(s, "education", { institution: p.department ? "Anna Tech University" : "Open University", degree: "B.E.", fieldOfStudy: p.department?.name ?? "Computer Science", startYear: 2022, endYear: 2026, grade: p.cgpa ? `${p.cgpa} CGPA` : undefined });
    await upsertSection(s, "project", { title: `${p.skills[0]} Showcase App`, description: `A production-style project built with ${p.skills.slice(0, 3).join(", ")}.`, githubUrl: "https://github.com/example/project", skills: p.skills.slice(0, 3).join(", "), published: true });
    await upsertSection(s, "certification", { name: `${p.skills[0]} Fundamentals`, issuer: "Coursera", issuedOn: "2025-03-01" });
    const pdf = await generateResumePdf({ fullName: s.name, headline: p.headline, email: s.email, skills: p.skills, education: [{ degree: "B.E.", institution: "Anna Tech University", endYear: 2026 }], experience: [], projects: [{ title: `${p.skills[0]} Showcase App`, skills: p.skills }], certifications: [], achievements: [] });
    const key = `resumes/${s.studentId}/seed-resume.pdf`;
    await storage().put(key, pdf, "application/pdf");
    resumeOf[s.id] = (await db.resume.create({ data: { studentId: s.studentId!, name: "Main Resume", fileKey: key, mimeType: "application/pdf", size: pdf.length, isDefault: true, source: "BUILDER" } })).id;
  }

  // ── Jobs
  const nimbusOwner = await actor(nimbus.owner.id);
  const orbitOwner = await actor(orbit.owner.id);
  const nimbusRecruiter = await actor(recruiter.id);
  const base = { workMode: "HYBRID" as const, employmentType: "FULL_TIME" as const, currency: "INR", experienceMin: 0, vacancies: 3, graduationYears: "", eligibleDepartments: "", collegeRestriction: "OPEN_TO_ALL" as const, questions: [] };
  const feJob = await createJob(nimbusOwner, { ...base, title: "Frontend Engineer", department: "Engineering", location: "Bengaluru", description: "Build the Nimbus web console with React, TypeScript and a design system used by millions.", responsibilities: "Ship features end-to-end\nOwn performance and accessibility", skills: "React, TypeScript, CSS", salaryMin: 900000, salaryMax: 1600000, deadline: days(30), minCgpa: 7, questions: [{ question: "Share a link to a UI you're proud of", required: true }] }, { publish: true });
  const beJob = await createJob(nimbusRecruiter, { ...base, title: "Backend Engineer", department: "Engineering", location: "Remote", workMode: "REMOTE", description: "Design and scale APIs and data pipelines in Python and Go for our cloud platform.", skills: "Python, Go, SQL, AWS", salaryMin: 1000000, salaryMax: 1800000, deadline: days(25) }, { publish: true });
  const dsJob = await createJob(orbitOwner, { ...base, title: "Data Analyst", department: "Analytics", location: "Mumbai", workMode: "ONSITE", description: "Turn payments data into insights for risk and growth teams using SQL and Python.", skills: "SQL, Python, Pandas", salaryMin: 700000, salaryMax: 1100000, deadline: days(20) }, { publish: true });
  const intern = await createJob(nimbusOwner, { ...base, title: "Software Engineering Intern", department: "Engineering", location: "Bengaluru", employmentType: "INTERNSHIP", stipend: 40000, durationMonths: 6, description: "Six-month internship working with senior engineers on real product features.", skills: "JavaScript, React, Python", deadline: days(15) }, { publish: true });
  await createJob(orbitOwner, { ...base, title: "DevOps Engineer", location: "Mumbai", description: "Own CI/CD, Kubernetes and observability for a high-throughput payments platform.", skills: "Docker, Kubernetes, Go", experienceMin: 1, salaryMin: 1200000, salaryMax: 2000000 }, { publish: true });
  await createJob(nimbusOwner, { ...base, title: "Product Designer", location: "Bengaluru", description: "Draft: design delightful developer experiences across web and CLI products." });

  // ── Applications through various stages (Workflow A)
  const [priya, rahul, ananya, karthik, meera, , divya, arjun, sam] = students as [Actor, Actor, Actor, Actor, Actor, Actor, Actor, Actor, Actor];
  const q = (await db.screeningQuestion.findFirstOrThrow({ where: { jobId: feJob.id } })).id;
  const apply = (s: Actor, jobId: string, answers: Record<string, string> = {}) => applyToJob(s, { jobId, resumeId: resumeOf[s.id]!, coverLetter: "I'd love to contribute to your team.", answers });

  const aPriya = await apply(priya, feJob.id, { [q]: "https://github.com/priya/design-system" });
  const aMeera = await apply(meera, feJob.id, { [q]: "https://meera.dev" });
  const aArjun = await apply(arjun, beJob.id).catch(() => null); // may be ineligible – fine
  const aRahul = await apply(rahul, beJob.id);
  const aAnanya = await apply(ananya, dsJob.id);
  const aSam = await apply(sam, beJob.id);
  await apply(karthik, dsJob.id);
  void aArjun;

  // Priya: full journey to hired
  for (const st of ["SCREENING", "SHORTLISTED"] as const) await moveStage(nimbusRecruiter, aPriya.id, st);
  await assignApplication(nimbusOwner, aPriya.id, recruiter.id);
  await setApplicationTags(nimbusRecruiter, aPriya.id, ["strong-portfolio", "campus"]);
  await rateApplication(nimbusRecruiter, aPriya.id, 5);
  await addCandidateNote(nimbusRecruiter, aPriya.id, "Excellent design-system work. Fast-track.");
  const iv1 = await scheduleInterview(nimbusRecruiter, { applicationId: aPriya.id, round: "ROUND_1", scheduledAt: days(1), mode: "ONLINE", meetingLink: "https://meet.example.com/nimbus-fe", panelistIds: [interviewer.id], durationMinutes: 60 });
  await db.interview.update({ where: { id: iv1.id }, data: { scheduledAt: days(-3), candidateConfirmed: true } });
  await submitFeedback(await actor(interviewer.id), iv1.id, { score: 9, recommendation: "STRONG_HIRE", strengths: "Deep React knowledge, clear communication", sharedWithCandidate: true });
  await moveStage(nimbusRecruiter, aPriya.id, "SELECTED");
  const offer = await createOffer(nimbusRecruiter, { applicationId: aPriya.id, title: "Frontend Engineer", salary: 1500000, joiningDate: days(45), location: "Bengaluru", notes: "Includes ₹1L joining bonus" });
  await sendOffer(nimbusRecruiter, offer.id);
  await respondToOffer(priya, offer.id, true);
  await hireCandidate(nimbusRecruiter, aPriya.id);

  // Meera: interview upcoming
  await moveStage(nimbusRecruiter, aMeera.id, "SCREENING");
  await moveStage(nimbusRecruiter, aMeera.id, "SHORTLISTED");
  await scheduleInterview(nimbusRecruiter, { applicationId: aMeera.id, round: "ROUND_1", scheduledAt: days(2), mode: "ONLINE", meetingLink: "https://meet.example.com/nimbus-meera", panelistIds: [interviewer.id], instructions: "Bring a laptop for a live coding round." });
  // Rahul: shortlisted; Sam: rejected; Ananya: offer pending response
  await moveStage(nimbusRecruiter, aRahul.id, "SCREENING");
  await moveStage(nimbusRecruiter, aRahul.id, "SHORTLISTED");
  await moveStage(nimbusRecruiter, aSam.id, "REJECTED", "Looking for more backend depth");
  for (const st of ["SCREENING", "SHORTLISTED", "SELECTED"] as const) await moveStage(orbitOwner, aAnanya.id, st);
  const o2 = await createOffer(orbitOwner, { applicationId: aAnanya.id, title: "Data Analyst", salary: 1000000, joiningDate: days(60), expiresAt: days(10) });
  await sendOffer(orbitOwner, o2.id);

  // ── Placement drive (Workflow B)
  const tpo = await actor(atu.owner.id);
  const drive = await createDrive(tpo, { title: "Campus Hiring Drive 2026", description: "Annual campus recruitment for the 2026 batch.", driveDate: days(14), registrationDeadline: days(10), venue: "Main Auditorium", minCgpa: 7, graduationYears: "2026", departmentIds: [depts.CSE!, depts.ECE!] });
  await setDriveStatus(tpo, drive.id, "PUBLISHED");
  await addScheduleItem(tpo, drive.id, { title: "Pre-placement talk", startsAt: days(14), venue: "Main Auditorium" });
  await addScheduleItem(tpo, drive.id, { title: "Online assessment", startsAt: new Date(days(14).getTime() + 2 * 3600_000), venue: "Lab 3" });
  await inviteCompanyToDrive(tpo, drive.id, orbit.org.id, "We'd love Orbit at our 2026 campus drive.");
  await inviteCompanyToDrive(tpo, drive.id, nimbus.org.id);
  const dc = await db.driveCompany.findFirstOrThrow({ where: { driveId: drive.id, companyId: orbit.org.id } });
  await respondToDriveInvite(orbitOwner, dc.id, true);
  const driveJob = await createJob(orbitOwner, { ...base, title: "Graduate Engineer Trainee", location: "Mumbai", description: "Campus role for the 2026 batch: rotate across engineering, data and product teams.", skills: "Java, Python, SQL", salaryMin: 800000, salaryMax: 800000, driveId: drive.id }, { publish: true });
  for (const s of [rahul, karthik, divya]) {
    await registerForDrive(s, drive.id);
    await apply(s, driveJob.id);
  }
  const divyaApp = await db.application.findFirstOrThrow({ where: { jobId: driveJob.id, studentId: divya.studentId! } });
  await moveStage(orbitOwner, divyaApp.id, "SHORTLISTED");

  // ── Internship (Workflow C)
  await shareInternship(tpo, intern.id, "Recommended for pre-final years");
  const aIntern = await apply(meera, intern.id);
  await moveStage(nimbusOwner, aIntern.id, "SELECTED");
  const io = await createOffer(nimbusOwner, { applicationId: aIntern.id, title: "SWE Intern", salary: 40000, joiningDate: days(-30) });
  await sendOffer(nimbusOwner, io.id);
  await respondToOffer(meera, io.id, true);
  await hireCandidate(nimbusOwner, aIntern.id);
  const placement = await db.internshipPlacement.findFirstOrThrow({ where: { applicationId: aIntern.id } });
  await setInternshipStatus(tpo, placement.id, "APPROVED");
  await db.internshipPlacement.update({ where: { id: placement.id }, data: { mentorName: "Neha Joshi", mentorEmail: "interviewer@nimbus.dev" } });
  await addInternshipUpdate(nimbusOwner, placement.id, { kind: "MENTOR_FEEDBACK", body: "Great progress on the dashboard revamp.", progress: 40, rating: 4 });

  // ── Partnerships
  for (const [companyName, stage, type, companyId] of [["Nimbus Labs", "ACTIVE_PARTNER", "RECRUITMENT", nimbus.org.id], ["Orbit Fintech", "MOU_PENDING", "INTERNSHIP", orbit.org.id], ["Zenith Motors", "MEETING_SCHEDULED", "TRAINING", undefined], ["Helix Bio", "PROSPECT", "RESEARCH", undefined]] as const)
    await upsertPartnership(tpo, { companyName, stage, type, companyId, industry: "Technology", contactName: "Partnerships Team", contactEmail: `partners@${companyName.split(" ")[0]!.toLowerCase()}.dev`, nextFollowUpAt: days(7).toISOString().slice(0, 10), lastInteractionAt: days(-5).toISOString().slice(0, 10), notes: "Discussed hiring plans for 2026." });

  // ── Events
  const ev = await upsertEvent(tpo, null, { title: "Cloud Careers Seminar", type: "SEMINAR", description: "Industry experts on careers in cloud computing.", startsAt: days(5).toISOString(), venue: "Seminar Hall A", capacity: 120 });
  await addSpeaker(tpo, ev, { name: "Ritika Menon", designation: "Head of Talent", company: "Nimbus Labs" });
  await setEventStatus(tpo, ev, "PUBLISHED");
  for (const s of [priya, rahul, ananya]) await registerForEvent(s, ev);
  const ws = await upsertEvent(tpo, null, { title: "Resume Writing Workshop", type: "WORKSHOP", description: "Hands-on resume clinic.", startsAt: days(3).toISOString(), venue: "Lab 1", capacity: 40 });
  await setEventStatus(tpo, ws, "PUBLISHED");
  for (const s of [rahul, karthik, divya]) await registerForEvent(s, ws);
  await db.event.update({ where: { id: ws }, data: { startsAt: days(-7), endsAt: days(-7) } }); // make it a past event for attendance/certificates
  await db.eventRegistration.updateMany({ where: { eventId: ws }, data: { attended: true } });

  // ── Support ticket
  await db.supportTicket.create({ data: { userId: orbit.owner.id, orgId: orbit.org.id, subject: "Need more recruiter seats", body: "We are onboarding 5 more recruiters next month. Can we upgrade?", priority: "MEDIUM" } });

  console.log(`
Seed complete. All accounts use password: ${PASSWORD}
  Super Admin     admin@jobos.dev
  Company owner   hr@nimbus.dev        (Nimbus Labs, verified)
  Recruiter       recruiter@nimbus.dev
  Interviewer     interviewer@nimbus.dev
  Company owner   talent@orbit.dev     (Orbit Fintech, verified)
  Company owner   hello@pendingrobotics.dev (pending verification)
  College TPO     placements@atu.dev   (Anna Tech University)
  College TPO     tpo@vit.dev
  Students        priya@student.dev (hired), meera@student.dev (interview + internship), ananya@student.dev (offer pending),
                  rahul@student.dev, karthik@student.dev, divya@student.dev, sam@student.dev (no college), pending@student.dev
`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
