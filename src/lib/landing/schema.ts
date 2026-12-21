import { z } from "zod";
import { SITE_BRAND } from "../brand";
import { SECTORS } from "../sectors";
import { SITE_IMAGES } from "../site-images";

/**
 * The landing page as admins edit it (Admin → Content & CMS → Landing page): what each section holds, the
 * built-in content, and the validation. components/site/landing-page.tsx draws it. No database here, so the
 * editor (a client component) imports it too.
 */

export const ICON_NAMES = [
  "graduation", "school", "briefcase", "network", "sparkles", "rocket", "handshake", "search", "trend", "cpu", "brain", "code",
  "chat", "puzzle", "folder", "users", "award", "target", "globe", "building", "idea", "shield", "book", "calendar",
] as const;
export type IconName = (typeof ICON_NAMES)[number];

/** A photo: one of the site's own (/images/site) or an uploaded one (/api/site-images). `focus` is a CSS object-position. */
export type LandingImage = { src: string; alt: string; width: number; height: number; focus: string };

const photo = (key: keyof typeof SITE_IMAGES, focus = "50% 50%"): LandingImage => {
  const { src, alt, width, height } = SITE_IMAGES[key];
  return { src, alt, width, height, focus };
};
const icon = (name: IconName): IconName => name;

// ───────── Built-in content ─────────

export const DEFAULT_SECTIONS = {
  home: {
    menu: "Home",
    title: "One Platform.",
    highlight: "Infinite",
    titleEnd: "Career Opportunities.",
    text: "Connecting students with industry-ready skills, helping colleges strengthen placements, and enabling corporates to discover and hire the right talent.",
    cards: [
      { eyebrow: "For Students", title: "Learn, build &", highlight: "get hired.", text: "Turn your education into a career. Discover job opportunities, internships, industry-oriented training and practical live projects to build the skills employers seek.", button: "Explore jobs", href: "/student/jobs" },
      { eyebrow: "For Colleges", title: "Grow your", highlight: "placements.", text: "Strengthen your placement ecosystem through industry connections, student development programs, internships, live projects and campus recruitment opportunities.", button: "Register your institution", href: "/register?type=COLLEGE" },
      { eyebrow: "For Companies", title: "Find your", highlight: "next hire.", text: "Find the right talent for your organization. Post job requirements, connect with qualified candidates, shortlist applicants and streamline your recruitment process.", button: "Start hiring", href: "/register?type=COMPANY" },
    ],
  },
  who: {
    menu: "Ecosystem",
    title: "Who We Serve",
    text: "Three dedicated sections for your three major stakeholders.",
    cards: [
      { icon: icon("graduation"), title: "For Students", text: "Turn your education into a career. Discover job opportunities, internships, industry-oriented training and practical live projects to build the skills employers seek.", tag: "Learn. Build. Apply. Get Hired.", button: "Explore Student Opportunities", href: "/student/jobs" },
      { icon: icon("school"), title: "For Colleges", text: "Strengthen your placement ecosystem through industry connections, student development programs, internships, live projects and campus recruitment opportunities.", tag: "Empower Students. Enhance Placements.", button: "Register Your Institution", href: "/register?type=COLLEGE" },
      { icon: icon("briefcase"), title: "For Corporates", text: "Find the right talent for your organization. Post job requirements, connect with qualified candidates, shortlist applicants and streamline your recruitment process.", tag: "Discover Talent. Hire Smarter.", button: "Hire Talent", href: "/register?type=COMPANY" },
    ],
  },
  offer: {
    menu: "Solutions",
    eyebrow: "What We Offer",
    title: "Everything You Need to",
    highlight: "Move Forward",
    text: "A complete ecosystem designed to prepare students for the professional world and help organizations access emerging talent.",
    cards: [
      { image: photo("offerJobs", "50% 25%"), title: "Job Opportunities", text: "Discover job openings across industries and apply directly." },
      { image: photo("offerTraining", "50% 25%"), title: "Skill Development & Training", text: "Industry-oriented training programs to enhance technical and professional skills." },
      { image: photo("offerProjects", "50% 25%"), title: "Live Projects & Internships", text: "Gain practical experience through real-world projects and internship opportunities." },
      { image: photo("offerRecruitment", "50% 25%"), title: "Corporate Recruitment", text: "Post vacancies, discover candidates, shortlist profiles and manage hiring." },
      { image: photo("graduate", "50% 25%"), title: "Campus Recruitment", text: "Connect colleges, students and employers through campus hiring initiatives." },
      { image: photo("offerReadiness", "50% 25%"), title: "Career Readiness", text: "Improve communication, interview preparation, workplace readiness and employability." },
    ],
  },
  how: {
    menu: "How It Works",
    eyebrow: "How It Works",
    title: "One Platform. Three Stakeholders. Endless Opportunities.",
    tabs: [
      { image: photo("hero", "50% 78%"), title: "Students", steps: ["Register and create your professional profile.", "Explore training, projects and internship opportunities.", "Develop skills and improve your employability.", "Discover jobs and apply to suitable opportunities.", "Track applications and progress towards your career."], button: "Register as a Student", href: "/register?type=STUDENT" },
      { image: photo("campus"), title: "Colleges", steps: ["Register your institution and onboard students.", "Identify student development requirements.", "Connect with training and industry opportunities.", "Coordinate campus recruitment and placement activities.", "Monitor student participation and outcomes."], button: "Register Your Institution", href: "/register?type=COLLEGE" },
      { image: photo("teamCafe"), title: "Corporates", steps: ["Register your company and create a corporate profile.", "Post job openings and hiring requirements.", "Search and discover suitable candidates.", "Shortlist applicants and schedule interviews.", "Hire the right talent for your organization."], button: "Register Your Company", href: "/register?type=COMPANY" },
    ],
  },
  why: {
    menu: "",
    eyebrow: "Why Choose Us?",
    title: "Transforming the Way Talent Meets Opportunity",
    text: "One platform for **students, colleges, trainers and corporates**: from industry-relevant skills and live projects to real jobs.",
    cards: [
      { icon: icon("network"), title: "One Connected Ecosystem", text: "Students, colleges, trainers and corporates under one platform." },
      { icon: icon("sparkles"), title: "Industry-Relevant Skills", text: "Training programs aligned with evolving industry requirements." },
      { icon: icon("rocket"), title: "Practical Learning", text: "Live projects and internships that help students gain hands-on experience." },
      { icon: icon("handshake"), title: "Direct Corporate Connections", text: "Connect students with employers and real job opportunities." },
      { icon: icon("search"), title: "Simplified Recruitment", text: "Help companies manage candidate discovery and hiring." },
      { icon: icon("trend"), title: "Career-Focused Approach", text: "Focus on employability, practical exposure and career progression." },
    ],
  },
  industries: {
    menu: "Industries",
    eyebrow: "Our Industry Connect",
    title: "Connecting Talent Across Industries",
    text: "Our platform aims to create career opportunities across multiple sectors.",
    cards: [
      { image: photo("sectorIt"), title: SECTORS.it.label as string },
      { image: photo("sectorPharma"), title: SECTORS.pharma.label as string },
      { image: photo("sectorManufacturing"), title: SECTORS.manufacturing.label as string },
      { image: photo("sectorBanking"), title: SECTORS.banking.label as string },
      { image: photo("sectorBusiness"), title: SECTORS.business.label as string },
      { image: photo("sectorEngineering"), title: SECTORS.engineering.label as string },
    ],
  },
  training: {
    menu: "",
    eyebrow: "Training & Skill Development",
    title: "Don't Just Earn a Degree.",
    highlight: "Build a Career.",
    lead: "Academic knowledge is important, but industry-ready skills make the difference.",
    text: "We facilitate structured training and development programs to help students bridge the gap between academic learning and corporate expectations.",
    listTitle: "Our focus areas",
    cards: [
      { icon: icon("cpu"), title: "Technical skills and emerging technologies" },
      { icon: icon("brain"), title: "Artificial Intelligence, Machine Learning and Data Science" },
      { icon: icon("code"), title: "Programming and software development" },
      { icon: icon("chat"), title: "Communication and interpersonal skills" },
      { icon: icon("puzzle"), title: "Aptitude and logical reasoning" },
      { icon: icon("briefcase"), title: "Interview preparation and workplace readiness" },
      { icon: icon("folder"), title: "Industry-oriented live projects" },
    ],
    button: "Explore Training Programs", href: "/register?type=STUDENT",
    image: photo("classroom"),
    badge: SITE_BRAND.message as string,
  },
  corporates: {
    menu: "For Companies",
    eyebrow: "For Corporates",
    title: "Find the Right Talent. Build Your Future Workforce.",
    text: "Simplify your recruitment journey by connecting directly with emerging talent from colleges and across the industry.",
    listTitle: "Corporate benefits",
    points: [
      "Post job openings and hiring requirements", "Access student and professional talent pools", "Search and shortlist suitable candidates",
      "Connect with colleges for campus recruitment", "Manage applications and interview processes", "Discover internship and entry-level talent",
    ],
    button: "Register Your Company", href: "/register?type=COMPANY",
    image: photo("corporateTeam", "30% 50%"),
  },
  cta: {
    eyebrow: "Students · Colleges · Corporates",
    title: "Your Journey Starts Here.",
    text: "Whether you are a student looking for your first opportunity, a college preparing students for the future, or a corporate searching for talent, we bring everyone together. Let's build a stronger connection between education, skills and employment.",
    button: "Join Our Ecosystem", href: "/#who",
    image: photo("ctaStudents"),
  },
  footer: {
    title: "About Us",
    text: "We are building an integrated career development and recruitment ecosystem that connects students, educational institutions, training providers and corporates. Our mission is to improve employability, strengthen industry-academia connections and create meaningful career opportunities.",
    instagram: SITE_BRAND.social.instagram as string,
    facebook: SITE_BRAND.social.facebook as string,
    x: SITE_BRAND.social.x as string,
  },
};

export type LandingSections = typeof DEFAULT_SECTIONS;
export type SectionId = keyof LandingSections;
/** Sections that can be moved and hidden, in their built-in order. The footer always closes the page. */
export const MOVABLE = ["home", "who", "offer", "how", "why", "industries", "training", "corporates", "cta"] as const satisfies readonly SectionId[];
export type MovableId = (typeof MOVABLE)[number];

export type LandingContent = { order: MovableId[]; hidden: MovableId[]; sections: LandingSections };
export const DEFAULT_LANDING: LandingContent = { order: [...MOVABLE], hidden: [], sections: DEFAULT_SECTIONS };

// ───────── What the editor shows for each section ─────────

export type FieldDef = { key: string; label: string; type: "text" | "textarea" | "lines" | "link" | "image" | "icon"; max?: number; optional?: boolean; hint?: string };
export type ListDef = { key: string; label: string; item: string; min: number; max: number; fields: FieldDef[] };
export type SectionDef = { name: string; hint: string; fields: FieldDef[]; list?: ListDef };

const menu: FieldDef = { key: "menu", label: "Name in the website menu", type: "text", max: 24, optional: true, hint: "Leave empty to keep the section out of the menu." };
const eyebrow: FieldDef = { key: "eyebrow", label: "Small heading", type: "text", max: 60, optional: true };
const title: FieldDef = { key: "title", label: "Heading", type: "text", max: 120 };
const highlight: FieldDef = { key: "highlight", label: "Highlighted end of the heading", type: "text", max: 40, optional: true };
const text: FieldDef = { key: "text", label: "Text", type: "textarea", max: 600, optional: true };
const button: FieldDef = { key: "button", label: "Button", type: "text", max: 40, optional: true, hint: "Leave empty for no button." };
const href: FieldDef = { key: "href", label: "Button opens", type: "link", hint: "A page such as /register?type=STUDENT, a section such as /#who, or a full https:// address." };
const image: FieldDef = { key: "image", label: "Image", type: "image" };
const iconField: FieldDef = { key: "icon", label: "Icon", type: "icon" };
const cardTitle: FieldDef = { key: "title", label: "Title", type: "text", max: 80 };
const cardText: FieldDef = { key: "text", label: "Text", type: "textarea", max: 300, optional: true };

export const SECTION_DEFS: Record<SectionId, SectionDef> = {
  home: {
    name: "Hero", hint: "The first thing visitors see: the heading among floating photos, then one card per audience",
    fields: [menu, title, { ...highlight, label: "Word on the coloured strip" }, { key: "titleEnd", label: "Second line of the heading", type: "text", max: 60, optional: true }, text],
    list: { key: "cards", label: "Audience cards", item: "card", min: 3, max: 3, fields: [{ ...eyebrow, max: 40 }, { ...cardTitle, label: "Heading", max: 60 }, { ...highlight, label: "Coloured end of the heading" }, { ...cardText, max: 400 }, { ...button, max: 30 }, href] },
  },
  who: { name: "Who we serve", hint: "One card per audience", fields: [menu, title, text], list: { key: "cards", label: "Audiences", item: "audience", min: 1, max: 6, fields: [iconField, cardTitle, { ...cardText, max: 400 }, { key: "tag", label: "Short line", type: "text", max: 60, optional: true }, button, href] } },
  offer: { name: "What we offer", hint: "Photo cards", fields: [menu, eyebrow, title, highlight, text], list: { key: "cards", label: "Offers", item: "offer", min: 1, max: 12, fields: [image, cardTitle, cardText] } },
  how: { name: "How it works", hint: "Steps for each audience, in tabs", fields: [menu, eyebrow, title], list: { key: "tabs", label: "Tabs", item: "tab", min: 1, max: 5, fields: [image, { ...cardTitle, max: 30 }, { key: "steps", label: "Steps (one per line)", type: "lines", max: 5 }, button, href] } },
  why: { name: "Why choose us", hint: "Reasons that scroll past the heading", fields: [menu, eyebrow, title, { ...text, hint: "Put **two stars** around words to make them bold." }], list: { key: "cards", label: "Reasons", item: "reason", min: 1, max: 10, fields: [iconField, cardTitle, cardText] } },
  industries: { name: "Industries", hint: "Cards with a cut-out photo", fields: [menu, eyebrow, title, text], list: { key: "cards", label: "Industries", item: "industry", min: 1, max: 12, fields: [{ ...image, hint: "Looks best as a PNG or WebP with a transparent background." }, cardTitle] } },
  training: { name: "Training & skill development", hint: "Focus areas beside a photo", fields: [menu, eyebrow, title, highlight, { key: "lead", label: "Opening line", type: "textarea", max: 300, optional: true }, text, image, { key: "badge", label: "Text on the photo", type: "text", max: 60, optional: true }, { key: "listTitle", label: "Heading of the list", type: "text", max: 60, optional: true }, button, href], list: { key: "cards", label: "Focus areas", item: "focus area", min: 1, max: 12, fields: [iconField, cardTitle] } },
  corporates: { name: "For corporates", hint: "Benefits on a team photo", fields: [menu, eyebrow, title, text, image, { key: "listTitle", label: "Heading of the list", type: "text", max: 60, optional: true }, { key: "points", label: "Benefits (one per line)", type: "lines", max: 12 }, button, href] },
  cta: { name: "Closing call to action", hint: "The last panel before the footer", fields: [eyebrow, title, text, image, button, href] },
  footer: { name: "Footer: About us", hint: "Always at the bottom of every page of the website", fields: [title, { ...text, max: 800 }, { key: "instagram", label: "Instagram link", type: "link", optional: true }, { key: "facebook", label: "Facebook link", type: "link", optional: true }, { key: "x", label: "X link", type: "link", optional: true }] },
};

// ───────── Validation ─────────

/** A path on this site, a section of the page, or a web, email or phone link. Never javascript: and the like. */
const LINK = /^(\/(?![/\\])|#|https?:\/\/|mailto:|tel:)\S*$/i;
const IMAGE_SRC = /^\/(images\/site|api\/site-images)\/[\w-]+\.(jpe?g|png|webp)$/i;

export const imageSchema = z.object({
  src: z.string().regex(IMAGE_SRC, "Upload the image again"),
  alt: z.string().trim().max(200),
  width: z.number().int().min(1).max(20000),
  height: z.number().int().min(1).max(20000),
  focus: z.string().regex(/^\d{1,3}% \d{1,3}%$/),
});

function fieldSchema(f: FieldDef): z.ZodTypeAny {
  if (f.type === "image") return imageSchema;
  if (f.type === "icon") return z.enum(ICON_NAMES);
  if (f.type === "lines") return z.array(z.string().trim().min(1).max(200, `${f.label}: each line can have 200 characters`)).min(1, `${f.label}: add at least one`).max(f.max ?? 12, `${f.label}: at most ${f.max ?? 12}`);
  if (f.type === "link") {
    const link = z.string().trim().max(500).regex(LINK, `${f.label}: start with / for a page of this site, or https://`);
    return f.optional ? z.union([z.literal(""), link]) : link;
  }
  const s = z.string().trim().max(f.max ?? 600, `${f.label}: at most ${f.max ?? 600} characters`);
  return f.optional ? s : s.min(1, `${f.label} can't be empty`);
}
const fieldsSchema = (fields: FieldDef[]) => Object.fromEntries(fields.map((f) => [f.key, fieldSchema(f)]));

const SECTION_SCHEMAS = Object.fromEntries(
  (Object.keys(SECTION_DEFS) as SectionId[]).map((id) => {
    const { fields, list } = SECTION_DEFS[id];
    return [id, z.object({ ...fieldsSchema(fields), ...(list ? { [list.key]: z.array(z.object(fieldsSchema(list.fields))).min(list.min).max(list.max) } : {}) })];
  }),
) as unknown as Record<SectionId, z.ZodTypeAny>;

/** Checks what an admin saves. The message names the section, so it can be found. */
export function parseLanding(input: unknown): { ok: true; content: LandingContent } | { ok: false; error: string } {
  const raw = (input ?? {}) as { order?: unknown; hidden?: unknown; sections?: Record<string, unknown> };
  const sections: Record<string, unknown> = {};
  for (const id of Object.keys(SECTION_DEFS) as SectionId[]) {
    const r = SECTION_SCHEMAS[id].safeParse(raw.sections?.[id]);
    if (!r.success) {
      const issue = r.error.issues[0]!;
      const at = issue.path.find((p): p is number => typeof p === "number");
      const list = SECTION_DEFS[id].list;
      return { ok: false, error: `${SECTION_DEFS[id].name}${at !== undefined && list && issue.path[0] === list.key ? `, ${list.item} ${at + 1}` : ""}: ${issue.message}` };
    }
    sections[id] = r.data;
  }
  const { order, hidden } = arrange(raw.order, raw.hidden);
  if (order.every((id) => hidden.includes(id))) return { ok: false, error: "Keep at least one section visible" };
  return { ok: true, content: { order, hidden, sections: sections as LandingSections } };
}

/** Every movable section exactly once; unknown ones are dropped and missing ones join at the end. */
function arrange(order: unknown, hidden: unknown) {
  const known = (v: unknown) => [...new Set(Array.isArray(v) ? v : [])].filter((id): id is MovableId => (MOVABLE as readonly unknown[]).includes(id));
  const given = known(order);
  return { order: [...given, ...MOVABLE.filter((id) => !given.includes(id))], hidden: known(hidden) };
}

/**
 * Stored content made safe to draw: a section that is missing or no longer valid (the app changed since it was
 * saved) falls back to its built-in content, so the website never breaks.
 */
export function resolveLanding(stored: unknown): LandingContent {
  if (!stored || typeof stored !== "object") return DEFAULT_LANDING;
  const raw = stored as { order?: unknown; hidden?: unknown; sections?: Record<string, object> };
  const sections = Object.fromEntries((Object.keys(SECTION_DEFS) as SectionId[]).map((id) => {
    const merged: Record<string, unknown> = { ...DEFAULT_SECTIONS[id], ...raw.sections?.[id] };
    // A field added to the list since it was saved takes the built-in value of the item in the same place.
    const list = SECTION_DEFS[id].list;
    const items = list && merged[list.key];
    if (list && Array.isArray(items)) {
      const builtIn = (DEFAULT_SECTIONS[id] as Record<string, unknown>)[list.key] as Record<string, unknown>[];
      merged[list.key] = items.map((item, i) => (item && typeof item === "object" ? { ...builtIn[i], ...item } : item));
    }
    const r = SECTION_SCHEMAS[id].safeParse(merged);
    return [id, r.success ? r.data : DEFAULT_SECTIONS[id]];
  }));
  return { ...arrange(raw.order, raw.hidden), sections: sections as unknown as LandingSections };
}

export const visibleSections = (c: LandingContent) => c.order.filter((id) => !c.hidden.includes(id));

/** The website menu: the visible sections that have a menu name, in page order. */
export function landingMenu(c: LandingContent): [id: string, name: string][] {
  return visibleSections(c).flatMap((id) => {
    const s = c.sections[id];
    return "menu" in s && s.menu ? [[id, s.menu] as [string, string]] : [];
  });
}
