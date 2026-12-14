import type { OrgType } from "@prisma/client";

/** Companies and colleges each have their own admin pages. */
export const ORG_TYPES: Record<OrgType, { href: string; singular: string; plural: string }> = {
  COMPANY: { href: "/admin/companies", singular: "Company", plural: "Companies" },
  COLLEGE: { href: "/admin/colleges", singular: "College", plural: "Colleges" },
};

export const orgHref = (o: { id: string; type: OrgType }) => `${ORG_TYPES[o.type].href}/${o.id}`;
