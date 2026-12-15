/**
 * The Resume Builder's designs. Safe for the browser: the PDFs are drawn in resume-pdf.ts, and the
 * pictures in public/resume-templates are its output for sample data.
 */
export const RESUME_TEMPLATE_IDS = ["classic", "modern"] as const;
export type ResumeTemplateId = (typeof RESUME_TEMPLATE_IDS)[number];

export const RESUME_TEMPLATES: { id: ResumeTemplateId; name: string; description: string }[] = [
  { id: "classic", name: "Classic", description: "Black and white, safe for any employer" },
  { id: "modern", name: "Modern", description: "Navy header with coloured headings" },
];
