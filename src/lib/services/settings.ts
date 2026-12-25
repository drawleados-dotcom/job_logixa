import { db } from "../db";
import { branchesByDegree } from "../branches";
import { AppError } from "../errors";

/** Platform rules editable by a Super Admin (System settings). Defaults apply until changed. */
export const SETTING_DEFAULTS = {
  requireOrgVerification: true as boolean,
  /** Jobs need platform approval before they go live. An employer's own setting (All employers) comes first: jobApprovalRequired. */
  requireJobApproval: false as boolean,
  /** Open business decision #1: "OPEN" = any student may register; "PARTNER_COLLEGES" = only students of colleges on Logixa. */
  studentRegistrationMode: "OPEN" as string,
  requirePhoneVerification: true as boolean,
  requireMfaForAdmins: false as boolean,
  maintenanceBanner: "" as string,
  /** Two different admins must approve a new company or college before it is verified. */
  fourEyesApproval: false as boolean,
  /** Hours a support ticket may wait for its first reply. */
  supportSlaHours: 48 as number,
  /** The features that send resume text to Anthropic's Claude, for students who agree (they also need ANTHROPIC_API_KEY). */
  aiResumeTools: true as boolean,
  /** AI Control Center switches for the rule-based features. Off: Student–Job Matching ranks and scores nothing (students are held to the employer's rules only). */
  aiMatching: true as boolean,
  /** Off: no profile strength meter and no resume ATS score. */
  aiReadiness: true as boolean,
  /** Off: employers get no hiring bottleneck report, panel, insights or SLA reminders. */
  aiBottlenecks: true as boolean,
  /** Wording of the notices the platform sends by itself (lib/notices.ts). */
  noticeJobTitle: "New role in {drive}" as string,
  noticeJobBody: '{company} posted "{job}". Apply from the drive page.' as string,
  noticeVerifiedTitle: "{organization} has been verified" as string,
  noticeVerifiedBody: "You now have full access to Talentsphere." as string,
  noticeDriveTitle: "Placement drive: {drive}" as string,
  noticeDriveBody: "You're eligible for {drive} on {date}. {deadline}" as string,
  /** The choices in the registration / profile / job eligibility dropdowns. Not on the settings page. */
  masterDegrees: [
    "B.E.", "B.Tech", "B.Sc", "BCA", "B.Com", "BBA", "B.A.", "B.Arch", "B.Pharm", "Diploma",
    "M.E.", "M.Tech", "M.Sc", "MCA", "MBA", "M.Com", "M.A.", "Ph.D",
  ] as string[],
  masterBranches: [
    "Computer Science & Engineering", "Information Technology", "Electronics & Communication", "Electrical & Electronics",
    "Mechanical Engineering", "Civil Engineering", "Chemical Engineering", "Biotechnology", "Artificial Intelligence & Data Science",
    "Mathematics", "Physics", "Chemistry", "Commerce", "Business Administration", "Economics", "English", "Other",
  ] as string[],
};
export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type Settings = typeof SETTING_DEFAULTS;

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const row = await db.systemSetting.findUnique({ where: { key: key as string } });
  return (row?.value as Settings[K]) ?? SETTING_DEFAULTS[key];
}

/** Refuses an action of a rule-based feature a Super Admin switched off in the AI Control Center. */
export async function requireFeatureOn(key: "aiMatching" | "aiReadiness" | "aiBottlenecks", name: string) {
  if (!(await getSetting(key))) throw new AppError(`${name} is switched off on this platform`);
}

export async function getAllSettings(): Promise<Settings> {
  const rows = await db.systemSetting.findMany();
  const out = { ...SETTING_DEFAULTS } as Record<string, unknown>;
  for (const r of rows) if (r.key in SETTING_DEFAULTS) out[r.key] = r.value;
  return out as Settings;
}

/** Branches / specializations to offer for each degree. */
export const degreeBranches = (s: Pick<Settings, "masterDegrees" | "masterBranches">) =>
  branchesByDegree(s.masterDegrees, s.masterBranches, SETTING_DEFAULTS.masterBranches);

/** Coerces raw form input to the type of the setting's default value. */
export function coerceSetting(key: SettingKey, value: unknown): unknown {
  const def = SETTING_DEFAULTS[key];
  if (Array.isArray(def)) {
    const arr = Array.isArray(value) ? value : String(value ?? "").split(/[\n,]/);
    return [...new Set(arr.map((x) => String(x).trim()).filter(Boolean))].slice(0, 200);
  }
  if (typeof def === "boolean") return value === true || value === "true";
  if (typeof def === "number") return Number(value);
  return String(value ?? "");
}

/** Graduation-year dropdown: recent batches plus the next four years (client requirement). */
export function graduationYearOptions(now = new Date()) {
  const y = now.getFullYear();
  const years: number[] = [];
  for (let v = y + 4; v >= y - 6; v--) years.push(v);
  return years;
}
