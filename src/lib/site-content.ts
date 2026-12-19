/**
 * Built-in website copy. FAQs fall back to these until an admin publishes FAQs under
 * Admin → Content (admin-published items always take precedence).
 */
export type Faq = { q: string; a: string; audience: "GENERAL" | "STUDENT" | "COLLEGE" | "EMPLOYER" };

export const DEFAULT_FAQS: Faq[] = [
  { audience: "GENERAL", q: "What is Talentsphere?", a: "Talentsphere is a campus recruitment, employment and career-readiness platform. Students find jobs and internships, colleges run placement drives and track outcomes, and employers post roles, screen applicants and hire — all in one place." },
  { audience: "GENERAL", q: "Is Talentsphere free for students?", a: "Yes. Creating a profile, applying for jobs and internships and tracking applications is free for students. Optional training programs will be offered later; buying one is never required to apply for ordinary jobs." },
  { audience: "STUDENT", q: "How do I register?", a: "Choose Student on the sign-up page, enter your details and college, then verify your email and your mobile number with a one-time code. Your college confirms your enrolment before you can join its campus drives." },
  { audience: "STUDENT", q: "Why can't I apply to some jobs?", a: "Employers set eligibility rules such as degree, branch, graduation year, minimum CGPA or backlogs. Your college may also have placement rules. The job page always tells you exactly which criterion you don't meet." },
  { audience: "STUDENT", q: "Who can see my profile and documents?", a: "Employers see your profile, resume and the documents you attach only when you apply to their job. Your college sees your applications and documents only if you choose to share them in Settings → Privacy." },
  { audience: "STUDENT", q: "Can I withdraw an application?", a: "Yes, any time before you are hired. Open the application and choose Withdraw. You can apply again later if the job is still open." },
  { audience: "COLLEGE", q: "How do we onboard our students?", a: "Import them from a CSV or Excel file, add them one by one, or let them self-register and verify them. Imported students get an email invitation to activate their account." },
  { audience: "COLLEGE", q: "Can we set our own placement rules?", a: "Yes. Under Placement Policy you can cap the offers a student may accept, block placed students except for dream offers above a salary threshold, limit active applications and set drive eligibility thresholds." },
  { audience: "COLLEGE", q: "How are placements verified?", a: "When an employer confirms that a student joined, the placement appears under Offers & Joining. Your placement officer then verifies it, which updates the student's placement status and your reports." },
  { audience: "EMPLOYER", q: "Why is my company pending verification?", a: "New employers are reviewed by the Talentsphere team before they can publish jobs, to keep the platform free of fraudulent listings. You can create drafts while you wait. Uploading registration documents speeds this up." },
  { audience: "EMPLOYER", q: "Can I hire through campus drives?", a: "Yes. Colleges invite employers to their placement drives. Accept an invitation, then post roles to the drive; only the college's registered, eligible students can apply." },
  { audience: "EMPLOYER", q: "Do we have to provide training or live projects?", a: "No. Employers may take part in live projects and training voluntarily, but it is never required. Talentsphere runs these programs independently." },
];
