/** The notices the platform sends by itself whose wording admins edit (Communications → Notices). Client-safe. */
export const NOTICES = {
  job: { title: "Student Opportunity Alerts", when: "Sent to students registered for a drive when an employer posts a job in it.", keys: ["noticeJobTitle", "noticeJobBody"], placeholders: ["drive", "company", "job"] },
  verified: { title: "Employer & College Verification Notices", when: "Sent to a company's or college's team when an admin verifies it.", keys: ["noticeVerifiedTitle", "noticeVerifiedBody"], placeholders: ["organization"] },
  drive: { title: "College Placement Updates", when: "Sent to eligible students when their college publishes a placement drive. {deadline} is the sentence with the last day to register, or nothing.", keys: ["noticeDriveTitle", "noticeDriveBody"], placeholders: ["drive", "date", "deadline"] },
} as const;
export type NoticeId = keyof typeof NOTICES;
export type NoticeKey = (typeof NOTICES)[NoticeId]["keys"][number];

const PLACEHOLDER = /\{(\w+)\}/g;

/** "New role in {drive}" with the values filled in. */
export const fillNotice = (text: string, values: Record<string, string>) =>
  text.replace(PLACEHOLDER, (all, name: string) => values[name] ?? all).replace(/[ \t]+/g, " ").trim();

/** Placeholders in `text` that the notice with this setting key can't fill. */
export function unknownPlaceholders(key: string, text: string) {
  const notice = Object.values(NOTICES).find((n) => (n.keys as readonly string[]).includes(key));
  return [...text.matchAll(PLACEHOLDER)].filter((m) => !(notice?.placeholders as readonly string[] | undefined)?.includes(m[1]!)).map((m) => m[0]);
}
