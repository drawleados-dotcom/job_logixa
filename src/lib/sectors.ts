/**
 * The sectors under "Our Industry Connect" on the home page, and the company industries
 * (components/forms/company-profile-form.tsx) whose jobs each one lists.
 */
export const SECTORS = {
  it: { label: "IT & Software", industries: ["Software", "IT Services", "E-commerce", "Telecom"] },
  pharma: { label: "Pharma & Healthcare", industries: ["Pharma", "Healthcare"] },
  manufacturing: { label: "Manufacturing", industries: ["Manufacturing", "Automotive"] },
  banking: { label: "Banking & Finance", industries: ["Banking & Finance", "Fintech"] },
  business: { label: "Business Services", industries: ["Consulting", "Education", "Media"] },
  engineering: { label: "Engineering", industries: ["Engineering & Construction"] },
} as const;

export type Sector = keyof typeof SECTORS;
export const isSector = (v: string | undefined): v is Sector => !!v && v in SECTORS;
