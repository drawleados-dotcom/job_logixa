import { z } from "zod";
import { SITE_BRAND } from "../brand";
import { SITE_IMAGES } from "../site-images";

/**
 * The landing page as admins edit it (Admin → Content & CMS → Landing page): what each section holds, the
 * built-in content, and the validation. components/site/dummy-landing-page.tsx draws it. No database here, so the
 * editor (a client component) imports it too.
 */

/** The design this content is for. Versions saved for the one before it have no number: see resolveLanding. */
export const LANDING_DESIGN = 2;

export const ICON_NAMES = [
  "graduation", "school", "briefcase", "network", "sparkles", "rocket", "handshake", "search", "trend", "cpu", "brain", "code",
  "chat", "puzzle", "folder", "users", "award", "target", "globe", "building", "idea", "shield", "book", "calendar",
  "landmark", "compass", "robot", "insights", "document", "tools", "person", "magnifier", "check", "send", "chart",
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

/** In a text with lines of its own ("\n"), the card breaks the line there too. */
export const DEFAULT_SECTIONS = {
  announcement: {
    items: [
      { icon: icon("rocket"), text: "Bridging the gap between education and employment" },
      { icon: icon("graduation"), text: "Students: jobs, internships and campus drives, all in one place" },
      { icon: icon("document"), text: "Build a resume and portfolio recruiters notice" },
      { icon: icon("landmark"), text: "Colleges: run campus placements from start to offer" },
      { icon: icon("briefcase"), text: "Employers: discover job-ready graduates" },
      { icon: icon("tools"), text: "Training and live projects for industry-ready skills" },
    ],
  },
  home: {
    menu: "Home",
    eyebrow: "Connecting Talent. Enabling Careers.",
    title: "Where Talent Meets",
    titleEnd: "Opportunity",
    text: "One platform for students to launch careers, colleges to manage placements, and employers to hire emerging talent.",
    image: { src: "/images/site/dummy-hero-band.webp", alt: "", width: 2140, height: 773, focus: "100% 50%" } as LandingImage,
    cards: [
      { image: photo("heroStudent", "50% 0%"), title: "For Students", text: "Your career journey starts here.", points: ["Find jobs & internships", "Access industry training", "Get career guidance"], button: "Explore Opportunities", href: "/jobs" },
      { image: photo("campus", "38% 50%"), title: "For Colleges", text: "Empower your students\nwith industry exposure.", points: ["Partner with corporates", "Manage student profiles", "Enhance placements"], button: "Register Your College", href: "/register?type=COLLEGE" },
      { image: photo("sectorBanking", "50% 0%"), title: "For Corporates", text: "Discover talent. Build\nyour future workforce.", points: ["Post jobs & internships", "Connect with colleges", "Hire top talent"], button: "Hire Talent", href: "/register?type=COMPANY" },
    ],
    services: [
      { icon: icon("briefcase"), title: "Jobs & Internships", text: "Find the right opportunities" },
      { icon: icon("rocket"), title: "Industry Training", text: "Build job-ready skills" },
      { icon: icon("code"), title: "Live Projects", text: "Gain hands-on experience" },
      { icon: icon("landmark"), title: "Campus Recruitment", text: "Connect with top companies" },
      { icon: icon("users"), title: "Talent Discovery", text: "Find and hire the best talent" },
      { icon: icon("compass"), title: "Career Guidance", text: "Plan your career path" },
    ],
  },
  journey: {
    menu: "",
    title: "Your Career Journey Starts Here",
    text: "A simple, guided path from profile to placement.",
    steps: [
      { icon: icon("person"), title: "Build Profile" },
      { icon: icon("magnifier"), title: "Explore" },
      { icon: icon("check"), title: "Check Readiness" },
      { icon: icon("book"), title: "Learn" },
      { icon: icon("send"), title: "Apply" },
      { icon: icon("chart"), title: "Track Progress" },
    ],
    toolsTitle: "Build Your Career Toolkit",
    toolsText: "Powerful tools to present your skills, showcase your work, and stay job-ready.",
    tools: [
      { title: "Resume Builder", text: "Create a standout resume with AI feedback." },
      { title: "Project Portfolio", text: "Showcase your projects and achievements." },
      { title: "Learning & Assessments", text: "Skill checks, training and progress tracking." },
    ],
  },
  why: {
    menu: "",
    eyebrow: "Why Talentsphere",
    title: "One Platform. Endless Career Possibilities.",
    text: "Everything students, colleges and employers need to move forward, together.",
    cards: [
      { icon: icon("target"), title: "Smart Career Matching", text: "Connect students with relevant jobs and internships." },
      { icon: icon("robot"), title: "AI-Powered Career Guidance", text: "Personalized recommendations for career development." },
      { icon: icon("insights"), title: "Career & Placement Intelligence", text: "Actionable insights for students, colleges, and employers." },
      { icon: icon("briefcase"), title: "Simplified Recruitment", text: "Manage hiring from discovery to selection." },
      { icon: icon("landmark"), title: "Campus-to-Career Connection", text: "Connect academic talent with industry opportunities." },
      { icon: icon("network"), title: "Connected Ecosystem", text: "Bring students, colleges, and employers together." },
    ],
  },
  who: {
    menu: "Ecosystem",
    eyebrow: "Who We Empower",
    title: "Empowering Talent. Enabling Success.",
    text: "From career aspirations to campus placements and smarter hiring.",
    cards: [
      { title: "For Students", text: "Build Skills. Discover Opportunities.\nLaunch Your Career.", points: ["Jobs and internships", "AI Career Copilot", "Career Readiness Score", "Resume building and optimization", "Skill gap analysis", "Application and interview tracking"], button: "Explore Student Portal", href: "/register?type=STUDENT" },
      { title: "For Colleges", text: "Empower Students.\nAccelerate Placements.", points: ["Student placement management", "Employer and campus-drive connections", "College Placement Health Score", "AI Placement Copilot", "Placement analytics", "Student career readiness monitoring"], button: "Explore College Solutions", href: "/register?type=COLLEGE" },
      { title: "For Employers", text: "Discover Talent. Simplify Hiring.\nBuild Stronger Teams.", points: ["Job and internship posting", "AI-assisted candidate matching", "Campus recruitment", "Recruitment Health Score", "Hiring Bottleneck Detector", "Recruitment pipeline analytics"], button: "Explore Employer Solutions", href: "/register?type=COMPANY" },
    ],
  },
  offer: {
    menu: "Solutions",
    eyebrow: "What Makes Talentsphere Different",
    title: "Beyond Job Listings. Built for Career Success.",
    text: "Intelligent tools for every stage of the career and recruitment journey.",
    cards: [
      { title: "AI Career Copilot", text: "Personalized guidance\nfor students." },
      { title: "Student Career Health Score", text: "Measure career preparation\nand improvement." },
      { title: "College Placement Intelligence", text: "Identify placement gaps\nand opportunities." },
      { title: "Recruitment Health Intelligence", text: "Understand recruitment\nperformance and bottlenecks." },
      { title: "Smart Talent Matching", text: "Match candidates with\nsuitable opportunities." },
      { title: "Connected Campus Recruitment", text: "Coordinate recruitment between\ninstitutions and employers." },
    ],
  },
  how: {
    menu: "How It Works",
    eyebrow: "How Talentsphere Works",
    title: "From Potential to Possibility, in Three Simple Steps",
    text: "Choose your journey and see how TalentSphere helps you move forward.",
    tabs: [
      {
        title: "For Students",
        step1: "Create your career profile.", step1Text: "Build a profile showcasing skills, education and goals.",
        step2: "Discover opportunities and improve readiness.", step2Text: "Find relevant roles and strengthen career preparation.",
        step3: "Apply, interview, and progress toward employment.", step3Text: "Track applications, interviews and career milestones.",
      },
      {
        title: "For Colleges",
        step1: "Set up your placement cell.", step1Text: "Add your institution, departments and student batches.",
        step2: "Connect with employers and plan campus drives.", step2Text: "Invite recruiters and schedule placement drives.",
        step3: "Track placements and improve outcomes.", step3Text: "Monitor offers, placement health and student readiness.",
      },
      {
        title: "For Employers",
        step1: "Post jobs and internships.", step1Text: "Describe roles, skills and eligibility in minutes.",
        step2: "Discover and match the right talent.", step2Text: "Find candidates and run campus recruitment drives.",
        step3: "Interview, select, and hire.", step3Text: "Track your pipeline from shortlist to offer.",
      },
    ],
  },
  intelligence: {
    menu: "",
    eyebrow: "AI-Powered Career & Recruitment Intelligence",
    title: "Smarter Decisions. Better Career Outcomes.",
    text: "Actionable insights tailored to students, colleges and employers.",
    cards: [
      { title: "Students", score: "Career Health Score", value: 76, insight: "Skill Gap Insights", bar: 65, copilot: "AI Career Copilot", copilotText: "View personalized recommendations" },
      { title: "Colleges", score: "Placement Health Score", value: 82, insight: "Placement Bottlenecks", bar: 72, copilot: "AI Placement Copilot", copilotText: "View personalized recommendations" },
      { title: "Employers", score: "Recruitment Health Score", value: 79, insight: "Hiring Bottlenecks", bar: 78, copilot: "Recruitment Insights", copilotText: "View personalized recommendations" },
    ],
    button: "Explore TalentSphere Intelligence",
    // Down to the audience cards in the hero (dummy-hero.tsx)
    href: "#portals",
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
/** Sections that can be moved and hidden, in their built-in order. The running line opens the page, the footer closes it. */
export const MOVABLE = ["home", "journey", "why", "who", "offer", "how", "intelligence"] as const satisfies readonly SectionId[];
export type MovableId = (typeof MOVABLE)[number];

export type LandingContent = { design: typeof LANDING_DESIGN; order: MovableId[]; hidden: MovableId[]; sections: LandingSections };
export const DEFAULT_LANDING: LandingContent = { design: LANDING_DESIGN, order: [...MOVABLE], hidden: [], sections: DEFAULT_SECTIONS };

// ───────── What the editor shows for each section ─────────

/** `decorative`: an image the page doesn't describe to screen readers, so the editor doesn't ask for a description. Numbers are from 0 to `max`. */
export type FieldDef = { key: string; label: string; type: "text" | "textarea" | "lines" | "link" | "image" | "icon" | "number"; max?: number; optional?: boolean; hint?: string; decorative?: boolean };
export type ListDef = { key: string; label: string; item: string; min: number; max: number; fields: FieldDef[] };
export type SectionDef = { name: string; hint: string; fields: FieldDef[]; lists: ListDef[] };

const menu: FieldDef = { key: "menu", label: "Name in the website menu", type: "text", max: 24, optional: true, hint: "Leave empty to keep the section out of the menu." };
const eyebrow: FieldDef = { key: "eyebrow", label: "Small heading", type: "text", max: 60, optional: true };
const title: FieldDef = { key: "title", label: "Heading", type: "text", max: 120 };
const text: FieldDef = { key: "text", label: "Text", type: "textarea", max: 600, optional: true };
const button: FieldDef = { key: "button", label: "Button", type: "text", max: 40, optional: true, hint: "Leave empty for no button." };
const href: FieldDef = { key: "href", label: "Button opens", type: "link", hint: "A page such as /register?type=STUDENT, a section such as /#who, or a full https:// address." };
const image: FieldDef = { key: "image", label: "Image", type: "image", decorative: true };
const iconField: FieldDef = { key: "icon", label: "Icon", type: "icon" };
const cardTitle: FieldDef = { key: "title", label: "Title", type: "text", max: 80 };
const cardText: FieldDef = { key: "text", label: "Text", type: "textarea", max: 300, optional: true };
const brokenText: FieldDef = { ...cardText, max: 160, hint: "Press Enter where the card should start a new line." };
const points: FieldDef = { key: "points", label: "Points (one per line)", type: "lines", max: 8 };
const step = (n: number): FieldDef[] => [
  { key: `step${n}`, label: `Step ${n}`, type: "text", max: 100 },
  { key: `step${n}Text`, label: `Step ${n}: text`, type: "text", max: 160, optional: true },
];

export const SECTION_DEFS: Record<SectionId, SectionDef> = {
  announcement: { name: "Running line", hint: "The messages that move past under the website menu", fields: [], lists: [{ key: "items", label: "Messages", item: "message", min: 1, max: 12, fields: [iconField, { key: "text", label: "Message", type: "text", max: 120 }] }] },
  home: {
    name: "Hero", hint: "The first thing visitors see: the heading beside the picture, one card per audience, then the services strip",
    fields: [
      menu, eyebrow, { ...title, label: "Heading, first line", max: 40 }, { key: "titleEnd", label: "Heading, second line", type: "text", max: 40, optional: true }, { ...text, max: 300 },
      { ...image, label: "Picture", hint: "A wide picture, about 2140 × 773 px. On computers the words lie over its left side; phones show its right side." },
    ],
    lists: [
      { key: "cards", label: "Audience cards", item: "card", min: 3, max: 3, fields: [image, { ...cardTitle, max: 40 }, brokenText, { ...points, max: 5 }, { ...button, label: "Link", max: 40, hint: "Leave empty for no link." }, { ...href, label: "Link opens" }] },
      { key: "services", label: "Services strip", item: "service", min: 1, max: 6, fields: [iconField, { ...cardTitle, max: 40 }, { ...cardText, type: "text", max: 80 }] },
    ],
  },
  journey: {
    name: "Career journey", hint: "The steps from profile to placement, then the career toolkit",
    fields: [menu, title, text, { key: "toolsTitle", label: "Toolkit heading", type: "text", max: 80 }, { key: "toolsText", label: "Toolkit text", type: "textarea", max: 300, optional: true }],
    lists: [
      { key: "steps", label: "Steps", item: "step", min: 1, max: 6, fields: [iconField, { ...cardTitle, label: "Name", max: 30 }] },
      { key: "tools", label: "Toolkit cards", item: "tool", min: 3, max: 3, fields: [{ ...cardTitle, max: 60 }, { ...cardText, max: 160 }] },
    ],
  },
  why: { name: "Why Talentsphere", hint: "Reason cards with an icon", fields: [menu, eyebrow, title, text], lists: [{ key: "cards", label: "Reasons", item: "reason", min: 1, max: 12, fields: [iconField, cardTitle, cardText] }] },
  who: { name: "Who we empower", hint: "One card per audience, with what each gets", fields: [menu, eyebrow, title, text], lists: [{ key: "cards", label: "Audiences", item: "audience", min: 3, max: 3, fields: [{ ...cardTitle, max: 40 }, brokenText, points, button, href] }] },
  offer: { name: "What makes us different", hint: "Feature cards", fields: [menu, eyebrow, title, text], lists: [{ key: "cards", label: "Features", item: "feature", min: 1, max: 12, fields: [cardTitle, brokenText] }] },
  how: { name: "How it works", hint: "Three steps for each audience, in tabs", fields: [menu, eyebrow, title, text], lists: [{ key: "tabs", label: "Tabs", item: "tab", min: 3, max: 3, fields: [{ ...cardTitle, label: "Tab name", max: 30 }, ...step(1), ...step(2), ...step(3)] }] },
  intelligence: {
    name: "Career & recruitment intelligence", hint: "A sample score card per audience, and a button",
    fields: [menu, eyebrow, title, text, button, href],
    lists: [{ key: "cards", label: "Score cards", item: "card", min: 3, max: 3, fields: [
      { ...cardTitle, max: 40 }, { key: "score", label: "Name of the score", type: "text", max: 60 }, { key: "value", label: "Score, out of 100", type: "number", max: 100 },
      { key: "insight", label: "Insight", type: "text", max: 60 }, { key: "bar", label: "Length of the insight's bar, in %", type: "number", max: 100 },
      { key: "copilot", label: "Copilot", type: "text", max: 60 }, { key: "copilotText", label: "Copilot: text", type: "text", max: 100, optional: true },
    ] }],
  },
  footer: { name: "Footer: About us", hint: "Always at the bottom of every page of the website", fields: [title, { ...text, max: 800 }, { key: "instagram", label: "Instagram link", type: "link", optional: true }, { key: "facebook", label: "Facebook link", type: "link", optional: true }, { key: "x", label: "X link", type: "link", optional: true }], lists: [] },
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
  if (f.type === "number") {
    const message = `${f.label}: a whole number from 0 to ${f.max ?? 100}`;
    return z.number({ required_error: message, invalid_type_error: message }).int(message).min(0, message).max(f.max ?? 100, message);
  }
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
    const { fields, lists } = SECTION_DEFS[id];
    return [id, z.object({ ...fieldsSchema(fields), ...Object.fromEntries(lists.map((l) => [l.key, z.array(z.object(fieldsSchema(l.fields))).min(l.min).max(l.max)])) })];
  }),
) as unknown as Record<SectionId, z.ZodTypeAny>;

/** Checks what an admin saves. The message names the section, so it can be found. */
export function parseLanding(input: unknown): { ok: true; content: LandingContent } | { ok: false; error: string } {
  const raw = (input ?? {}) as { design?: unknown; order?: unknown; hidden?: unknown; sections?: Record<string, unknown> };
  // An editor left open since before the design changed
  if (raw.design !== LANDING_DESIGN) return { ok: false, error: "The landing page has a new design. Reload this page to edit it." };
  const sections: Record<string, unknown> = {};
  for (const id of Object.keys(SECTION_DEFS) as SectionId[]) {
    const r = SECTION_SCHEMAS[id].safeParse(raw.sections?.[id]);
    if (!r.success) {
      const issue = r.error.issues[0]!;
      const at = issue.path.find((p): p is number => typeof p === "number");
      const list = SECTION_DEFS[id].lists.find((l) => l.key === issue.path[0]);
      return { ok: false, error: `${SECTION_DEFS[id].name}${at !== undefined && list ? `, ${list.item} ${at + 1}` : ""}: ${issue.message}` };
    }
    sections[id] = r.data;
  }
  const { order, hidden } = arrange(raw.order, raw.hidden);
  if (order.every((id) => hidden.includes(id))) return { ok: false, error: "Keep at least one section visible" };
  return { ok: true, content: { design: LANDING_DESIGN, order, hidden, sections: sections as LandingSections } };
}

/** Every movable section exactly once; unknown ones are dropped and missing ones join at the end. */
function arrange(order: unknown, hidden: unknown) {
  const known = (v: unknown) => [...new Set(Array.isArray(v) ? v : [])].filter((id): id is MovableId => (MOVABLE as readonly unknown[]).includes(id));
  const given = known(order);
  return { order: [...given, ...MOVABLE.filter((id) => !given.includes(id))], hidden: known(hidden) };
}

type Stored = { design?: unknown; order?: unknown; hidden?: unknown; sections?: Record<string, Record<string, unknown> | undefined> };

/** Was this saved for the design before this one? */
export const isOldDesign = (stored: unknown) => !!stored && typeof stored === "object" && (stored as Stored).design !== LANDING_DESIGN;

/**
 * Content saved for the design before this one: its sections had the same names but other words and cards, which
 * this design never showed. What it did take from them is kept: the order, which are hidden, their names in the
 * menu, and the footer. The journey and the intelligence cards went with the hero and How It Works, so they follow them.
 */
function fromOldDesign(old: Stored): Stored {
  const follow = (v: unknown) => (Array.isArray(v) ? v.flatMap((id) => (id === "home" ? ["home", "journey"] : id === "how" ? ["how", "intelligence"] : [id])) : v);
  const menus = MOVABLE.flatMap((id) => (typeof old.sections?.[id]?.menu === "string" ? [[id, { menu: old.sections[id].menu }] as const] : []));
  return { order: follow(old.order), hidden: follow(old.hidden), sections: { ...Object.fromEntries(menus), footer: old.sections?.footer } };
}

/**
 * Stored content made safe to draw: a section that is missing or no longer valid (the app changed since it was
 * saved) falls back to its built-in content, so the website never breaks.
 */
export function resolveLanding(stored: unknown): LandingContent {
  if (!stored || typeof stored !== "object") return DEFAULT_LANDING;
  const raw = isOldDesign(stored) ? fromOldDesign(stored as Stored) : (stored as Stored);
  const sections = Object.fromEntries((Object.keys(SECTION_DEFS) as SectionId[]).map((id) => {
    const merged: Record<string, unknown> = { ...DEFAULT_SECTIONS[id], ...raw.sections?.[id] };
    // A field added to a list since it was saved takes the built-in value of the item in the same place.
    for (const list of SECTION_DEFS[id].lists) {
      const items = merged[list.key];
      if (!Array.isArray(items)) continue;
      const builtIn = (DEFAULT_SECTIONS[id] as Record<string, unknown>)[list.key] as Record<string, unknown>[];
      merged[list.key] = items.map((item, i) => (item && typeof item === "object" ? { ...builtIn[i], ...item } : item));
    }
    const r = SECTION_SCHEMAS[id].safeParse(merged);
    return [id, r.success ? r.data : DEFAULT_SECTIONS[id]];
  }));
  return { design: LANDING_DESIGN, ...arrange(raw.order, raw.hidden), sections: sections as unknown as LandingSections };
}

export const visibleSections = (c: LandingContent) => c.order.filter((id) => !c.hidden.includes(id));

/** The website menu: the visible sections that have a menu name, in page order. */
export function landingMenu(c: LandingContent): [id: string, name: string][] {
  return visibleSections(c).flatMap((id) => {
    const s = c.sections[id];
    return "menu" in s && s.menu ? [[id, s.menu] as [string, string]] : [];
  });
}
