/** Which branches / specializations belong to which degree, for sign-up and the student profile. */

const OTHER = "Other";

const ENGINEERING = [
  "Computer Science & Engineering", "Information Technology", "Artificial Intelligence & Data Science", "Artificial Intelligence & Machine Learning",
  "Cyber Security", "Electronics & Communication", "Electrical & Electronics", "Electronics & Instrumentation", "Mechanical Engineering",
  "Mechatronics", "Robotics & Automation", "Automobile Engineering", "Aeronautical Engineering", "Aerospace Engineering", "Production Engineering",
  "Industrial Engineering", "Civil Engineering", "Chemical Engineering", "Petroleum Engineering", "Metallurgical & Materials Engineering",
  "Mining Engineering", "Marine Engineering", "Biotechnology", "Biomedical Engineering", "Agricultural Engineering", "Food Technology",
  "Textile Technology", "Environmental Engineering",
];
const PG_ENGINEERING = [
  "Computer Science & Engineering", "Information Technology", "Software Engineering", "Artificial Intelligence & Data Science",
  "Artificial Intelligence & Machine Learning", "Cyber Security", "Electronics & Communication", "VLSI Design", "Embedded Systems",
  "Communication Systems", "Electrical & Electronics", "Power Systems", "Power Electronics & Drives", "Control Systems", "Mechanical Engineering",
  "Thermal Engineering", "CAD / CAM", "Manufacturing Engineering", "Robotics & Automation", "Industrial Engineering", "Civil Engineering",
  "Structural Engineering", "Construction Management", "Transportation Engineering", "Geotechnical Engineering", "Environmental Engineering",
  "Chemical Engineering", "Metallurgical & Materials Engineering", "Biotechnology", "Biomedical Engineering",
];
const SCIENCE = [
  "Computer Science", "Information Technology", "Data Science", "Artificial Intelligence & Machine Learning", "Cyber Security", "Mathematics",
  "Statistics", "Physics", "Chemistry", "Electronics", "Biotechnology", "Microbiology", "Biochemistry", "Botany", "Zoology", "Life Sciences",
  "Environmental Science", "Forensic Science", "Food Science & Nutrition", "Psychology", "Geology", "Geography", "Agriculture", "Nursing",
  "Visual Communication",
];
const ARTS = [
  "English", "Economics", "History", "Political Science", "Public Administration", "Psychology", "Sociology", "Social Work", "Philosophy",
  "Geography", "Journalism & Mass Communication", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Sanskrit", "Foreign Languages", "Fine Arts",
];
const BUSINESS = ["Finance", "Marketing", "Human Resources", "Operations", "International Business", "Business Analytics", "Information Systems",
  "Entrepreneurship", "Logistics & Supply Chain", "Healthcare Management", "Banking & Insurance"];

/** Keyed by the degree without dots, spaces or case: "B.Sc" and "BSC" are the same degree. */
const BY_DEGREE: Record<string, string[]> = {
  be: ENGINEERING,
  btech: ENGINEERING,
  me: PG_ENGINEERING,
  mtech: PG_ENGINEERING,
  bsc: SCIENCE,
  msc: [...SCIENCE.filter((b) => b !== "Artificial Intelligence & Machine Learning"), "Applied Mathematics", "Organic Chemistry", "Analytical Chemistry", "Bioinformatics"],
  bca: ["Computer Applications", "Data Science", "Artificial Intelligence & Machine Learning", "Cloud Computing", "Cyber Security", "Software Development", "Data Analytics"],
  mca: ["Computer Applications", "Data Science", "Artificial Intelligence & Machine Learning", "Cloud Computing", "Cyber Security", "Software Engineering", "Data Analytics"],
  bcom: ["Commerce", "Accounting & Finance", "Computer Applications", "Banking & Insurance", "Corporate Secretaryship", "Taxation", "Professional Accounting", "E-Commerce", "Business Analytics", "International Business"],
  mcom: ["Commerce", "Accounting & Finance", "Computer Applications", "Banking & Insurance", "Taxation", "Business Analytics", "International Business"],
  bba: ["Business Administration", ...BUSINESS, "Aviation Management", "Hospitality & Tourism"],
  mba: ["Business Administration", ...BUSINESS, "Agribusiness", "Hospitality & Tourism"],
  ba: ARTS,
  ma: ARTS,
  barch: ["Architecture", "Interior Design", "Landscape Architecture", "Urban Planning"],
  march: ["Architecture", "Interior Design", "Landscape Architecture", "Urban Planning", "Urban Design"],
  bpharm: ["Pharmacy"],
  mpharm: ["Pharmaceutics", "Pharmacology", "Pharmaceutical Chemistry", "Pharmaceutical Analysis", "Pharmacognosy", "Pharmacy Practice"],
  diploma: ["Computer Engineering", "Information Technology", "Electronics & Communication", "Electrical & Electronics", "Electronics & Instrumentation",
    "Mechanical Engineering", "Mechatronics", "Automobile Engineering", "Production Engineering", "Civil Engineering", "Chemical Engineering",
    "Textile Technology", "Agricultural Engineering", "Architecture", "Pharmacy", "Hotel Management", "Fashion Design"],
  // Ph.D isn't listed: research is done in any field, so it gets every branch.
};

const key = (degree: string) => degree.toLowerCase().replace(/[^a-z]/g, "");
const unique = (names: string[]) => [...new Set(names)];

/**
 * The branches to offer for each degree. The Super Admin's branch list (System settings) still counts: a
 * default branch removed there is offered nowhere, and one added there that no degree here knows is offered
 * for every degree. A degree not known here gets the whole list. "Other" always comes last.
 */
export function branchesByDegree(degrees: string[], branches: string[], defaultBranches: string[]): Record<string, string[]> {
  const known = new Set([...defaultBranches, ...Object.values(BY_DEGREE).flat()]);
  const removed = new Set(defaultBranches.filter((b) => !branches.includes(b)));
  const added = branches.filter((b) => !known.has(b));
  const all = unique([...branches, ...Object.values(BY_DEGREE).flat()]);
  return Object.fromEntries(degrees.map((degree) => {
    const own = BY_DEGREE[key(degree)];
    const names = (own ? unique([...own, ...added]) : all).filter((b) => b !== OTHER && !removed.has(b));
    return [degree, [...names, OTHER]];
  }));
}
