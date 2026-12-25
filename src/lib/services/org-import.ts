import type { OrgType } from "@prisma/client";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { AppError } from "../errors";
import { audit } from "../audit";
import { emailLayout, escapeHtml, sendEmail } from "../email";
import { requireSuperAdmin } from "../auth/guards";
import type { Actor } from "../auth/actor";
import { issueToken, orgSlug } from "../auth/service";
import { headerKey, type SheetRow } from "../spreadsheet";

/**
 * Super Admin bulk import of companies or colleges from a CSV / Excel file or a Google Sheet.
 * Each row becomes an organization with its profile, a FREE plan and an OWNER account for the row's
 * email. The owner is pre-created as INVITED: they set a password from the activation email and then
 * confirm the imported profile in onboarding.
 */

export const MAX_IMPORT_ROWS = 1000;

const optStr = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);
const optEmail = z.string().trim().toLowerCase().optional().transform((v) => v || undefined).pipe(z.string().email("is not a valid email").optional());
const optUrl = z.string().trim().optional()
  .transform((v) => (!v ? undefined : /^https?:\/\//i.test(v) ? v : `https://${v}`))
  .pipe(z.string().url("is not a valid web address").optional());
const optYear = z.string().trim().optional()
  .transform((v) => (v ? Number(v) : undefined))
  .pipe(z.number({ invalid_type_error: "must be a year" }).int("must be a year").min(1800, "must be a year").max(2100, "must be a year").optional());

const rowSchema = z.object({
  name: z.string({ required_error: "is required" }).trim().min(2, "is required").max(150),
  officialEmail: z.string({ required_error: "is required" }).trim().toLowerCase().min(1, "is required").email("is not a valid email"),
  ownerName: optStr(100),
  website: optUrl,
  description: optStr(5000),
  address: optStr(300),
  city: optStr(100),
  state: optStr(100),
  country: optStr(100),
  phone: optStr(30),
  // company
  industry: optStr(100),
  companySize: optStr(50),
  hrContactName: optStr(100),
  hrContactDesignation: optStr(100),
  hrContactEmail: optEmail,
  hrContactPhone: optStr(30),
  registrationId: optStr(60),
  // college
  accreditation: optStr(200),
  universityAffiliation: optStr(200),
  establishedYear: optYear,
  placementOfficer: optStr(100),
  placementEmail: optEmail,
  placementPhone: optStr(30),
});
type ImportRow = z.infer<typeof rowSchema>;
type Field = keyof ImportRow;

const COMMON: Record<string, Field> = {
  name: "name", "organization": "name", "organisation": "name", "organization name": "name", "organisation name": "name",
  email: "officialEmail", "email address": "officialEmail", "official email": "officialEmail", "e mail": "officialEmail", "login email": "officialEmail", "owner email": "officialEmail", "admin email": "officialEmail",
  "contact name": "ownerName", "owner name": "ownerName", "owner": "ownerName", "admin name": "ownerName", "contact person": "ownerName",
  website: "website", "website url": "website", url: "website", "web site": "website",
  description: "description", about: "description",
  address: "address", "street address": "address",
  city: "city", town: "city", state: "state", province: "state", country: "country",
  phone: "phone", "phone number": "phone", mobile: "phone", "contact number": "phone", telephone: "phone",
};
const HEADERS: Record<OrgType, Record<string, Field>> = {
  COMPANY: {
    ...COMMON,
    company: "name", "company name": "name",
    industry: "industry", sector: "industry",
    "company size": "companySize", size: "companySize", employees: "companySize", "no of employees": "companySize", "number of employees": "companySize",
    "hr contact name": "hrContactName", "hr name": "hrContactName", "hr contact": "hrContactName",
    "hr contact designation": "hrContactDesignation", "hr designation": "hrContactDesignation",
    "hr contact email": "hrContactEmail", "hr email": "hrContactEmail",
    "hr contact phone": "hrContactPhone", "hr phone": "hrContactPhone", "hr mobile": "hrContactPhone",
    "registration id": "registrationId", cin: "registrationId", gstin: "registrationId", gst: "registrationId", "gst number": "registrationId",
  },
  COLLEGE: {
    ...COMMON,
    college: "name", "college name": "name", institution: "name", "institution name": "name", "institute name": "name",
    accreditation: "accreditation", naac: "accreditation", "naac grade": "accreditation",
    university: "universityAffiliation", "university affiliation": "universityAffiliation", affiliation: "universityAffiliation", "affiliated university": "universityAffiliation",
    "established year": "establishedYear", established: "establishedYear", "year established": "establishedYear", "year of establishment": "establishedYear",
    "placement officer": "placementOfficer", tpo: "placementOfficer", "tpo name": "placementOfficer", "placement officer name": "placementOfficer",
    "placement email": "placementEmail", "placement officer email": "placementEmail", "tpo email": "placementEmail",
    "placement phone": "placementPhone", "placement officer phone": "placementPhone", "tpo phone": "placementPhone",
  },
};

/** The header row of the downloadable template, with one example row. */
export const IMPORT_TEMPLATES: Record<OrgType, string> = {
  COMPANY:
    "Company Name,Email,Contact Name,Website,Industry,Company Size,City,State,Country,Phone,HR Contact Name,HR Designation,HR Email,HR Phone,Registration ID,Description\n" +
    "Acme Software,hr@acme.example,Priya Sharma,acme.example,Software,51-200,Bengaluru,Karnataka,India,+91 80 4000 1000,Priya Sharma,Talent Lead,hr@acme.example,+91 98450 00000,,We build software for logistics teams.\n",
  COLLEGE:
    "College Name,Email,Contact Name,Website,City,State,Country,Phone,Accreditation,University,Established Year,Placement Officer,Placement Email,Placement Phone,Description\n" +
    "Sunrise Institute of Technology,tpo@sunrise.example,Ravi Kumar,sunrise.example,Chennai,Tamil Nadu,India,+91 44 2000 1000,NAAC A,Anna University,1998,Ravi Kumar,tpo@sunrise.example,+91 98400 00000,Engineering college with five departments.\n",
};

export type ImportResult = {
  total: number;
  created: number;
  skipped: { row: number; name: string; reason: string }[];
  failed: { row: number; name?: string; error: string }[];
};

const label = (f: string) => f.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^official /, "");

function mapRow(type: OrgType, raw: SheetRow) {
  const out: Partial<Record<Field, string>> = {};
  for (const [k, v] of Object.entries(raw)) {
    const field = HEADERS[type][headerKey(k)];
    if (field && typeof v === "string" && v.trim() && !out[field]) out[field] = v.trim();
  }
  return out;
}

export async function importOrganizations(
  actor: Actor | null, type: OrgType, rows: SheetRow[],
  opts: { status: "VERIFIED" | "PENDING"; sendInvites: boolean; ip?: string },
): Promise<ImportResult> {
  const admin = requireSuperAdmin(actor);
  if (!rows.length) throw new AppError("The sheet has no data rows under the header row");
  if (rows.length > MAX_IMPORT_ROWS) throw new AppError(`Import at most ${MAX_IMPORT_ROWS} rows at a time`);
  const noun = type === "COMPANY" ? "company" : "college";
  const mapped = rows.map((r) => mapRow(type, r));
  if (!mapped.some((m) => m.name) || !mapped.some((m) => m.officialEmail)) {
    throw new AppError(`The header row needs a "${type === "COMPANY" ? "Company Name" : "College Name"}" column and an "Email" column. Download the template to see every column.`);
  }

  // What already exists, looked up once: organization names of this type, and account emails.
  const emails = [...new Set(mapped.map((m) => m.officialEmail?.toLowerCase()).filter((e): e is string => !!e))];
  const [orgs, users] = await Promise.all([
    db.organization.findMany({ where: { type }, select: { name: true } }),
    db.user.findMany({ where: { email: { in: emails } }, select: { email: true } }),
  ]);
  const takenNames = new Set(orgs.map((o) => o.name.trim().toLowerCase()));
  const takenEmails = new Set(users.map((u) => u.email));
  const seenEmails = new Set<string>();

  const result: ImportResult = { total: rows.length, created: 0, skipped: [], failed: [] };
  for (const [i, m] of mapped.entries()) {
    const row = i + 2; // the header is row 1
    const parsed = rowSchema.safeParse(m);
    if (!parsed.success) {
      result.failed.push({ row, name: m.name, error: parsed.error.issues.map((x) => `${label(String(x.path[0]))} ${x.message}`).join("; ") });
      continue;
    }
    const v = parsed.data;
    const nameKey = v.name.toLowerCase();
    if (takenNames.has(nameKey)) { result.skipped.push({ row, name: v.name, reason: `A ${noun} with this name already exists` }); continue; }
    if (seenEmails.has(v.officialEmail)) { result.failed.push({ row, name: v.name, error: `${v.officialEmail} is used by an earlier row` }); continue; }
    if (takenEmails.has(v.officialEmail)) { result.failed.push({ row, name: v.name, error: `${v.officialEmail} already has a Talentsphere account` }); continue; }

    try {
      const { ownerName, ...profile } = v;
      const owner = await db.$transaction(async (tx) => {
        const org = await tx.organization.create({
          data: {
            ...profile, // only this type's columns are mapped (HEADERS)
            type,
            slug: await orgSlug(v.name, tx),
            status: opts.status,
            verifiedAt: opts.status === "VERIFIED" ? new Date() : null,
            subscription: { create: { plan: "FREE", status: "ACTIVE", seats: 3 } },
          },
        });
        // onboardedAt stays empty: on first sign-in the owner reviews the imported profile.
        const u = await tx.user.create({ data: { email: v.officialEmail, name: ownerName ?? v.hrContactName ?? v.placementOfficer ?? v.name, role: type, status: "INVITED" } });
        await tx.orgMember.create({ data: { orgId: org.id, userId: u.id, role: "OWNER" } });
        await audit({ actorId: admin.id, orgId: org.id, action: "org.imported", entityType: "Organization", entityId: org.id, meta: { status: opts.status, owner: u.email }, ip: opts.ip }, tx);
        return { org, user: u };
      });
      takenNames.add(nameKey);
      seenEmails.add(v.officialEmail);
      result.created++;
      if (opts.sendInvites) await sendOwnerInvite(owner.user.id, owner.user.email, owner.org.name, type);
    } catch (e) {
      result.failed.push({ row, name: v.name, error: e instanceof AppError ? e.message : "Could not be saved" });
    }
  }
  await audit({ actorId: admin.id, action: type === "COMPANY" ? "admin.companies_imported" : "admin.colleges_imported", entityType: "Organization", meta: { created: result.created, skipped: result.skipped.length, failed: result.failed.length, status: opts.status }, ip: opts.ip });
  return result;
}

/** Activation email for the owner of an imported organization. Also used to resend it. */
export async function sendOwnerInvite(userId: string, email: string, orgName: string, type: OrgType) {
  const token = await issueToken(userId, "ACCOUNT_INVITE");
  const url = `${env.appUrl}/invite/${token}?kind=account`;
  const doWhat = type === "COMPANY" ? "post jobs and hire from partner colleges" : "run placement drives and manage your students";
  await sendEmail({
    to: email,
    subject: `${orgName} is on Logixa: activate your account`,
    html: emailLayout(`Activate ${orgName} on Logixa`, `Logixa has set up <b>${escapeHtml(orgName)}</b> for you. Set your password, check your ${type === "COMPANY" ? "company" : "college"} profile, and you're ready to ${doWhat}.`, { label: "Activate account", url }),
  });
  return url;
}
