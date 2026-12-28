/** Portfolio projects: the choices on Add Project, and where a project shows. Safe for the browser. */

export const PROJECT_TYPE_IDS = ["ACADEMIC", "PERSONAL", "INTERNSHIP", "LIVE", "HACKATHON", "FREELANCE", "OPEN_SOURCE"] as const;
export const PROJECT_TYPE_LABEL: Record<(typeof PROJECT_TYPE_IDS)[number], string> = {
  ACADEMIC: "Academic", PERSONAL: "Personal", INTERNSHIP: "Internship", LIVE: "Live project", HACKATHON: "Hackathon", FREELANCE: "Freelance", OPEN_SOURCE: "Open source",
};
export const PROJECT_STATUS_IDS = ["COMPLETED", "IN_PROGRESS", "ON_HOLD"] as const;
export const PROJECT_STATUS_LABEL: Record<(typeof PROJECT_STATUS_IDS)[number], string> = { COMPLETED: "Completed", IN_PROGRESS: "In progress", ON_HOLD: "On hold" };
export const PROJECT_CATEGORIES = [
  "Web Development", "Mobile Apps", "Data Analytics", "Data Science & AI", "Cloud & DevOps", "Cyber Security", "Embedded Systems & IoT", "Electronics", "Mechanical & CAD",
  "Civil & Architecture", "Design & UX", "Business & Marketing", "Finance", "Research", "Other",
];
/** Suggestions only: any role can be typed. */
export const PROJECT_ROLES = [
  "Data Analyst", "Frontend Developer", "Backend Developer", "Full Stack Developer", "Mobile App Developer", "Machine Learning Engineer", "UI/UX Designer", "Tester", "Team Lead", "Project Manager", "Researcher", "Design Engineer",
];
export const MAX_PROJECT_FILES = 6;

export const projectTypeLabel = (t?: string | null) => PROJECT_TYPE_LABEL[t as keyof typeof PROJECT_TYPE_LABEL] as string | undefined;
export const projectStatusLabel = (s?: string | null) => PROJECT_STATUS_LABEL[s as keyof typeof PROJECT_STATUS_LABEL] as string | undefined;

/** On generated resumes: the student's choice or, where they were never asked, whether it is in the portfolio. */
export const isOnResume = (p: { draft: boolean | null; onResume: boolean | null; published: boolean }) => !p.draft && (p.onResume ?? p.published);

/** A project as a resume describes it: the summary, what the student did and what came of it, a line each. */
export const projectText = (p: { description: string | null; contribution: string | null; outcome: string | null }) =>
  [p.description, p.contribution, p.outcome].filter(Boolean).join("\n") || null;
