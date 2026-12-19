import type { OrgType } from "@prisma/client";

/** Companies and colleges each have their own admin pages: the section (`href`) and the table under it (`list`). */
export const ORG_TYPES: Record<OrgType, { href: string; list: string; section: string; singular: string; plural: string }> = {
  COMPANY: { href: "/admin/companies", list: "/admin/companies/all", section: "Employer Management", singular: "Employer", plural: "Employers" },
  COLLEGE: { href: "/admin/colleges", list: "/admin/colleges/all", section: "College Management", singular: "College", plural: "Colleges" },
};

export const orgHref = (o: { id: string; type: OrgType }) => `${ORG_TYPES[o.type].href}/${o.id}`;
