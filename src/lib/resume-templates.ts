import { z } from "zod";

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
 * The built-in layouts. The Super Admin's templates (ResumeTemplate) are each drawn with one of them, in
 * their own colours; until any are edited, students get these as they are.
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

/** Always there, for everyone: the builder starts on it. */
export const DEFAULT_RESUME_TEMPLATE = "classic";
export const templatesFor = (kind: ResumeKind) => RESUME_TEMPLATES.filter((t) => t.kinds.includes(kind));
export const layoutInfo = (layout: ResumeTemplateId) => RESUME_TEMPLATES.find((t) => t.id === layout)!;

// ───────── Colours ─────────

const NAVY = "#01216f", TEAL = "#0f766e", SLATE = "#1e293b", WHITE = "#ffffff";
/** Each layout's own colours: `color` for the headings and lines, `band` for a header band or side column. */
export const LAYOUT_COLORS: Record<ResumeTemplateId, { color: string; band?: string }> = {
  classic: { color: "#000000" }, executive: { color: NAVY }, corporate: { color: TEAL, band: SLATE }, profile: { color: NAVY, band: NAVY }, spotlight: { color: TEAL },
  academic: { color: "#000000" }, fresh: { color: TEAL }, campus: { color: NAVY, band: "#eaf0fb" }, portrait: { color: TEAL },
};
export type TemplateColors = { color?: string | null; bandColor?: string | null };

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `a` with `share` (0 to 1) of `b` mixed in. */
export const mixColor = (a: string, b: string, share: number) => {
  const y = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v + (y[i]! - v) * share).toString(16).padStart(2, "0")).join("")}`;
};
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** WCAG contrast, 1 to 21. Text needs at least 4.5. */
export const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** White or near-black, whichever reads better on the colour. */
export const textOn = (bg: string) => (contrast(WHITE, bg) >= contrast(SLATE, bg) ? WHITE : SLATE);

// ───────── Templates the Super Admin edits ─────────

/** `everyPlan`: for all students; otherwise only for the student plans in `planIds`. */
export type ResumeTemplateRow = { id: string; layout: ResumeTemplateId; name: string; description: string; color: string | null; bandColor: string | null; active: boolean; everyPlan: boolean; planIds: string[]; sortOrder: number };
/** A template as a student gets it. `locked`: the plans it comes with, when the student's isn't one of them. */
export type StudentTemplate = Pick<ResumeTemplateRow, "id" | "layout" | "name" | "description" | "color" | "bandColor"> & { kinds: readonly ResumeKind[]; photo: boolean; locked: string[] | null };

export const DEFAULT_TEMPLATE_ROWS: readonly ResumeTemplateRow[] = RESUME_TEMPLATES.map((t, i) => ({
  id: t.id, layout: t.id, name: t.name, description: t.description, color: null, bandColor: null, active: true, everyPlan: true, planIds: [], sortOrder: i,
}));
export const MAX_TEMPLATES = 30;

const hex = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Choose a colour").nullish().transform((v) => v ?? null);
export const templateColorsSchema = z.object({ layout: z.enum(RESUME_TEMPLATE_IDS), color: hex.refine((v) => !v || contrast(v, WHITE) >= 4.5, "Choose a darker colour: the headings are printed on white"), bandColor: hex });
export const resumeTemplateSchema = templateColorsSchema.extend({
  name: z.string().trim().min(2, "Give the template a name").max(30, "Keep the name to 30 characters"),
  description: z.string().trim().min(2, "Describe it in a few words").max(80, "Keep the description to 80 characters"),
  everyPlan: z.boolean().default(true),
  planIds: z.array(z.string().max(60)).max(50).default([]),
}).superRefine((v, ctx) => {
  if (!v.everyPlan && !v.planIds.length) ctx.addIssue({ code: "custom", path: ["planIds"], message: "Choose at least one plan" });
});
export type ResumeTemplateInput = z.input<typeof resumeTemplateSchema>;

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
/** Each kind's templates (by id), laid out with the student's details. */
export type ResumePreviews = Record<ResumeKind, Record<string, ResumeLayout>>;
