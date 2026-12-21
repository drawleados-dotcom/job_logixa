/**
 * Is this file a resume at all? Asked once, when it is uploaded, before anything is scored: a job
 * description or a project report has headings, skills and an email too, so a score alone can't tell.
 *
 * A resume must give a way to reach the person and show at least two of education, work and skills. What
 * it shows is added up as points, and wording that belongs to another kind of document takes points away.
 */

/** What the analyser already found in the text. */
export type ResumeSigns = {
  text: string;
  words: number;
  pages: number | null;
  /** Sections found by their heading. */
  sections: Set<string>;
  contact: { name?: string; email?: string; phone?: string; linkedin?: string; github?: string };
  hasDegree: boolean;
  skills: number;
};

/** `needs`: signs to be taken for one. `headings`: it has headings like a resume's, so having them is no answer to its signs. */
const OTHER_DOCUMENTS: { what: string; needs: number; headings?: true; signs: RegExp[] }[] = [
  { what: "a job description", needs: 1, headings: true, signs: [/\b(we are|we're|is) (currently )?(looking|hiring|seeking|searching) (for|an?)\b/i, /\bjob description\b/i, /^\W*(about the (role|job|position|company|team)|who we are|what you will do|what you'll do|how to apply|perks( and benefits)?|benefits|requirements|job requirements|key requirements)\W*$/im, /\b(the|an?) (ideal|successful|right|suitable) candidate\b/i, /\bcandidates? (should|must|will) (have|be)\b/i, /\b(send|email|share|submit) your (resume|cv)\b/i, /\bequal opportunity employer\b/i] },
  { what: "a letter", needs: 1, signs: [/^\W*dear\s+[a-z]/im, /\bto whom(soever)? it may concern\b/i, /\byours (sincerely|faithfully|truly)\b/i, /\bwe are pleased to (offer|inform)\b/i, /\bI am writing to (apply|express)\b/i] },
  { what: "an invoice or a bill", needs: 1, signs: [/\b(tax invoice|proforma invoice|invoice (no|number|date)|bill to|amount (due|payable)|sub-?total|grand total|purchase order (no|number))\b/i] },
  { what: "a certificate", needs: 1, signs: [/\bthis is to certify\b/i, /\bis hereby (awarded|certified|granted)\b/i] },
  { what: "a mark sheet or an exam paper", needs: 1, signs: [/\b(statement of marks|marks? ?(sheet|statement|memo)|grade (sheet|card)|semester grade report|hall ticket|admit card)\b/i, /\banswer (all|any)\b.{0,20}\bquestions?\b/i, /\bmax(imum|\.)?\s*(marks)?\s*:?\s*\d{2,3}\s*marks\b/i, /\btime\s*:\s*(three|two|one|\d)\s*(hours?|hrs?)\b/i] },
  { what: "a report or a paper", needs: 2, headings: true, signs: [/^\W*abstract\W*$/im, /^\W*(table of )?contents\W*$/im, /^\W*(\d+\.?\s*)?introduction\W*$/im, /^\W*(\d+\.?\s*)?(literature (survey|review)|methodology|proposed system|existing system|system (design|architecture)|results and discussion|problem statement)\W*$/im, /^\W*(\d+\.?\s*)?(conclusion|future (scope|work|enhancements?)|bibliography)\W*$/im, /^\W*chapter\s+(\d+|[ivx]+)\b/im, /\bin partial fulfil?lment\b/i, /\b(functional|non-functional|software) requirements\b/i] },
  { what: "a syllabus or course notes", needs: 2, headings: true, signs: [/\bcourse (outcomes?|objectives?|code)\b/i, /^\W*(unit|module)[\s-]*(\d+|[ivx]+)\b/im, /^\W*(text|reference) ?books?\W*$/im, /\bsyllabus\b/i, /\blearning outcomes\b/i, /\blecture\s+(notes|\d+)\b/i] },
  { what: "a guide to writing resumes", needs: 1, headings: true, signs: [/\b(how to write|tips for|guide to)\b.{0,30}\b(resume|cv)\b/i, /\b(resume|cv) (tips|writing|guide|checklist)\b/i, /\byour (resume|cv)\b/i] },
  { what: "a page about a company", needs: 2, headings: true, signs: [/^\W*(about us|our (services|clients|products|team|mission|vision|story)|services|contact us|why choose us|testimonials)\W*$/im, /\bwe (are|design|build|offer|provide|deliver|help|specialise|specialize)\b/i, /\bour (clients|customers|services|company|products)\b/i] },
  { what: "an agreement", needs: 1, signs: [/\b(hereinafter|terms and conditions|governing law|in witness whereof|party of the first part|the parties agree)\b/i] },
];

const DATE_RANGE = /\b(19|20)\d{2}\b\s*(?:-|–|—|to|till|until)\s*(?:[a-z]{3,9}\.?\s*)?(?:(19|20)?\d{2}\b|present|current|now|date|ongoing)/i;
const SCHOOL = /\b(university|college|institute|cgpa|sslc|hsc|higher secondary|10th|12th)\b/i;
const WORK = /\b(intern(ship)?|worked|employed|projects?)\b/i;
const PERSONAL = /\bhereby declare\b|\b(date of birth|marital status|father'?s name|languages known|career objective)\b/i;
/** The least a resume shows. The clear ones reach 9 or more, so one stray phrase doesn't turn a resume away. */
const ENOUGH = 6;

/** Why this isn't a resume, for the student to read, or null when it is one. */
export function whyNotResume(d: ResumeSigns): string | null {
  if (d.words < 12) return "We couldn't read any text in this file. It may be a photo or a scan. Export your resume from Word or Google Docs as a PDF or DOCX.";

  const has = (k: string) => d.sections.has(k);
  const work = has("experience") || has("projects");
  // A section counts by its heading, and for less when only its content is there.
  const education = has("education") ? 1.5 : d.hasDegree || SCHOOL.test(d.text) ? 0.75 : 0;
  const experience = work ? 1.5 : WORK.test(d.text) || DATE_RANGE.test(d.text) ? 0.75 : 0;
  const skills = has("skills") ? 1.5 : d.skills >= 4 ? 0.75 : 0;
  const reachable = !!(d.contact.email || d.contact.phone);
  const headings = [has("education"), work, has("skills")].filter(Boolean).length;
  const parts = [education, experience, skills].filter(Boolean).length;

  const others = OTHER_DOCUMENTS.map((o) => {
    const hits = o.signs.filter((re) => re.test(d.text)).length;
    // A letter or certificate has no resume headings: with all three there, it is a resume with one attached.
    return { what: o.what, hits, points: hits < o.needs ? 0 : !o.headings ? (headings === 3 ? 3 : 7) : hits > o.needs ? 7 : 4 };
  }).filter((o) => o.points).sort((x, y) => y.points - x.points || y.hits - x.hits);
  const start = d.text.slice(0, Math.max(400, d.text.length / 4));
  const points = education + experience + skills
    + (d.contact.name ? 1 : 0) + (d.contact.email ? 1.5 : 0) + (d.contact.phone ? 1.5 : 0) + (d.contact.linkedin || d.contact.github ? 1 : 0)
    + (d.contact.email && start.includes(d.contact.email) || d.contact.phone && start.includes(d.contact.phone) ? 0.5 : 0)
    + Math.min(1.5, ["summary", "certifications", "achievements", "activities"].filter(has).length * 0.5)
    + (DATE_RANGE.test(d.text) ? 1 : 0) + (PERSONAL.test(d.text) ? 0.5 : 0)
    - (others[0]?.points ?? 0) - (others.length > 1 ? 1 : 0)
    - (d.pages && d.pages > 8 ? 4 : 0) - (d.words > 3500 ? 2 : 0);

  if (reachable && headings >= 1 && parts >= 2 && points >= ENOUGH) return null;
  if (others[0]) return `This looks like ${others[0].what}, not a resume. Upload your own resume.`;
  const missing = [!reachable && "an email or phone number", !has("education") && "an Education section", !work && "an Experience or Projects section", !has("skills") && "a Skills section"].filter(Boolean) as string[];
  if (!missing.length) return "This doesn't look like a resume. Upload your own resume.";
  return `This doesn't look like a resume. We couldn't find ${missing.length > 1 ? `${missing.slice(0, -1).join(", ")} or ${missing.at(-1)}` : missing[0]}.`;
}
