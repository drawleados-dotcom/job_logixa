/**
 * The Resume Builder's designs, and the page layout shared by the PDF and the on-screen preview.
 * Safe for the browser: the layout itself is worked out on the server, in resume-pdf.ts.
 */
export const RESUME_TEMPLATE_IDS = ["classic", "modern"] as const;
export type ResumeTemplateId = (typeof RESUME_TEMPLATE_IDS)[number];

export const RESUME_TEMPLATES: { id: ResumeTemplateId; name: string; description: string }[] = [
  { id: "classic", name: "Classic", description: "Black and white, safe for any employer" },
  { id: "modern", name: "Modern", description: "Navy header with coloured headings" },
];

/** A CV puts education and projects first, for students without work experience; a resume leads with the experience. */
export const RESUME_KIND_IDS = ["cv", "resume"] as const;
export type ResumeKind = (typeof RESUME_KIND_IDS)[number];

export const RESUME_KINDS: { id: ResumeKind; name: string; audience: string; description: string }[] = [
  { id: "cv", name: "CV", audience: "For freshers", description: "Education, skills and projects come first." },
  { id: "resume", name: "Resume", audience: "For experienced", description: "Skills and work experience come first." },
];

/** A4 in PDF points. */
export const RESUME_PAGE = { width: 595, height: 842 } as const;

export type ResumeFontWeight = "regular" | "medium" | "semibold" | "bold";
/** Positions are PDF points measured from the bottom left of the page; colours are #rrggbb. */
export type ResumeOp =
  | { kind: "text"; text: string; x: number; y: number; width: number; size: number; font: ResumeFontWeight; color: string; href?: string }
  | { kind: "rect"; x: number; y: number; width: number; height: number; color: string };
/** What to draw on each page. */
export type ResumeLayout = ResumeOp[][];
export type ResumePreviews = Record<ResumeKind, Record<ResumeTemplateId, ResumeLayout>>;
