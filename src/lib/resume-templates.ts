/**
 * The Resume Builder's designs, and the page layout shared by the PDF and the on-screen preview.
 * Safe for the browser: the layout itself is worked out on the server, in resume-pdf.ts.
 */

/** A CV puts education and projects first, for students without work experience; a resume leads with the experience. */
export const RESUME_KIND_IDS = ["cv", "resume"] as const;
export type ResumeKind = (typeof RESUME_KIND_IDS)[number];

export const RESUME_KINDS: { id: ResumeKind; name: string; audience: string; description: string }[] = [
  { id: "cv", name: "CV", audience: "For freshers", description: "Education, skills and projects come first." },
  { id: "resume", name: "Resume", audience: "For experienced", description: "Skills and work experience come first." },
];

export const RESUME_TEMPLATE_IDS = ["classic", "executive", "corporate", "profile", "spotlight", "academic", "fresh", "campus", "portrait"] as const;
export type ResumeTemplateId = (typeof RESUME_TEMPLATE_IDS)[number];

/**
 * Classic is offered for both, and is where the builder starts; each of the others belongs to the CV or
 * the resume. `photo`: shows the student's profile photo (their initials without one). Those are harder for
 * an ATS to read, so only the others are marked ATS friendly.
 */
export const RESUME_TEMPLATES: { id: ResumeTemplateId; name: string; description: string; kinds: readonly ResumeKind[]; photo: boolean }[] = [
  { id: "classic", name: "Classic", description: "Black and white, safe for any employer", kinds: ["cv", "resume"], photo: false },
  { id: "executive", name: "Executive", description: "Centred name, navy headings with a rule", kinds: ["resume"], photo: false },
  { id: "corporate", name: "Corporate", description: "Dark header band, teal underlined headings", kinds: ["resume"], photo: false },
  { id: "profile", name: "Profile", description: "Navy side column with your photo and skills", kinds: ["resume"], photo: true },
  { id: "spotlight", name: "Spotlight", description: "Photo beside your name, shaded headings", kinds: ["resume"], photo: true },
  { id: "academic", name: "Academic", description: "Centred name, grey heading bars", kinds: ["cv"], photo: false },
  { id: "fresh", name: "Fresh", description: "Teal edge stripe and square markers", kinds: ["cv"], photo: false },
  { id: "campus", name: "Campus", description: "Light side column with your photo and skills", kinds: ["cv"], photo: true },
  { id: "portrait", name: "Portrait", description: "Photo centred above your name", kinds: ["cv"], photo: true },
];

export const DEFAULT_RESUME_TEMPLATE: ResumeTemplateId = "classic";
export const templatesFor = (kind: ResumeKind) => RESUME_TEMPLATES.filter((t) => t.kinds.includes(kind));
export const templateFits = (id: ResumeTemplateId, kind: ResumeKind) => RESUME_TEMPLATES.some((t) => t.id === id && t.kinds.includes(kind));

/** A4 in PDF points. */
export const RESUME_PAGE = { width: 595, height: 842 } as const;

export type ResumeFontWeight = "regular" | "medium" | "semibold" | "bold";
/**
 * Positions are PDF points measured from the bottom left of the page; colours are #rrggbb. `photo` is the
 * student's photo, cropped to a circle; `src` is where the on-screen preview loads it from.
 */
export type ResumeOp =
  | { kind: "text"; text: string; x: number; y: number; width: number; size: number; font: ResumeFontWeight; color: string; href?: string }
  | { kind: "rect"; x: number; y: number; width: number; height: number; color: string }
  | { kind: "circle"; cx: number; cy: number; r: number; color: string }
  | { kind: "photo"; x: number; y: number; size: number; src: string | null };
/** What to draw on each page. */
export type ResumeLayout = ResumeOp[][];
/** Each kind's templates, laid out with the student's details. */
export type ResumePreviews = Record<ResumeKind, Partial<Record<ResumeTemplateId, ResumeLayout>>>;
