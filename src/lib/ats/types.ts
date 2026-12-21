// Shapes of an ATS resume check. Plain data only: the report is returned from a server action.

/** Text and layout signals read from a resume file (src/lib/ats/extract.ts). */
export type ExtractedResume = {
  kind: "pdf" | "docx";
  /** Body text, line by line, in reading order as a parser sees it. */
  text: string;
  pages: number | null;
  sizeBytes: number;
  layout: {
    /** PDF pages that are images with (almost) no text: scans or "print to image" exports. */
    scannedPages: number;
    images: number;
    /** Text set in two or more columns (PDF: estimated from text positions; DOCX: section columns). */
    multiColumn: boolean;
    tables: number;
    textBoxes: number;
    /** Text in page headers/footers (DOCX); many ATS skip these. */
    headerFooterText: string;
    /** Hyperlink targets in the file, including links behind icons or words. */
    links: string[];
  };
};

export type CategoryKey = "match" | "background" | "parse" | "contact" | "sections" | "content" | "grammar";
export type CheckStatus = "pass" | "warn" | "fail";
export type IssueType = "spelling" | "grammar" | "capitalization" | "punctuation" | "style";

export type AtsCheck = {
  id: string;
  category: CategoryKey;
  label: string;
  status: CheckStatus;
  /** What was found, in a sentence. */
  detail: string;
  /** How to fix it (only when not passing). */
  fix?: string;
  weight: number;
  /** 0–1 credit when the check is graded rather than pass/warn/fail. */
  credit?: number;
};

export type GrammarIssue = {
  type: IssueType;
  message: string;
  /** The offending text as it appears in the resume. */
  found: string;
  suggestion?: string;
  /** Surrounding text of the first occurrence. */
  context: string;
  /** Where `found` occurs in `AtsReport.text` (first 20). */
  positions: number[];
  count: number;
};

export type BulletRewrite = { original: string; suggestion: string; reasons: string[] };

export type KeywordResult = {
  name: string;
  kind: "required" | "preferred" | "skill" | "soft" | "keyword";
  weight: number;
  found: boolean;
  count: number;
};

export type JobMatch = {
  score: number;
  job: { title: string; company?: string; id?: string };
  keywords: KeywordResult[];
  title: { status: "full" | "partial" | "none"; matchedWords: string[] };
  education?: { required: string[]; found: boolean };
  experienceMin?: number;
};

export type AtsReport = {
  checkedAt: string;
  resume: { id: string; name: string; fileType: "PDF" | "DOCX"; pages: number | null; words: number; sizeKb: number };
  /** Overall score, including the job match when a job was given. */
  score: number;
  /** Score without the job match: stored on the resume and shown on the Resumes page. */
  baseScore: number;
  /** Why the score without a job isn't higher, when something essential is missing. */
  held?: string;
  /** Set when the file isn't a resume, saying why: the scores are 0 and mean nothing. */
  notResume?: string;
  label: string;
  categories: { key: CategoryKey; label: string; score: number; weight: number }[];
  checks: AtsCheck[];
  suggestions: { id: string; title: string; detail: string; priority: "high" | "medium" | "low"; category: CategoryKey }[];
  issues: GrammarIssue[];
  issueCounts: Record<IssueType, number>;
  bullets: { total: number; quantified: number; actionVerb: number; rewrites: BulletRewrite[] };
  sections: { key: string; label: string; found: boolean; heading?: string }[];
  unknownHeadings: string[];
  contact: { name?: string; email?: string; phone?: string; linkedin?: string; github?: string; website?: string; location?: string };
  /** Skills from the skills dictionary found anywhere on the resume. */
  skillsFound: string[];
  match?: JobMatch;
  /** The text an ATS extracts from the file ("what the ATS sees"). */
  text: string;
};

export type AiReview = {
  overall: string;
  strengths: string[];
  grammar: { original: string; corrected: string; explanation: string }[];
  rewrites: { original: string; improved: string; why: string }[];
  summarySuggestion: string;
  missingKeywords: string[];
};
