/** Public website brand: Talentsphere is a subsidiary of Logixa Technologies (website and sign-in pages). */
export const SITE_BRAND = {
  name: "Talentsphere",
  tagline: "From Classroom to Career.",
  message: "Learn. Build. Connect. Get Hired.",
  /** The running line above the website's header. */
  mission: "Bridging the Gap Between Education and Employment",
  parent: "Logixa Technologies",
  /** Footer social icons, until an admin sets the real links (Content & CMS → Landing page → Footer). */
  social: {
    instagram: "https://www.instagram.com/",
    facebook: "https://www.facebook.com/",
    x: "https://x.com/",
  },
  description:
    "Empowering students with industry-ready skills, connecting colleges with career opportunities, and helping corporates discover the right talent.",
} as const;

/** Product branding in one place (UI, emails, PDFs, metadata). */
export const BRAND = {
  name: "Logixa",
  tagline: "Campus recruitment, employment & career readiness",
  description:
    "Logixa connects students, colleges and employers on one platform — jobs, internships, campus placement drives and career-readiness tracking.",
  /** Brand palette taken from the Logixa logo */
  colors: { navy: "#012070", blue: "#023495", teal: "#029583" },
} as const;
