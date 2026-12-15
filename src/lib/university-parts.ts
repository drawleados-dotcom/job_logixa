/**
 * The college list marks everything with "University" in its name as a university, so a university's
 * faculties, departments, schools and colleges are marked too ("Osmania University Faculty of Law",
 * "University College of Law, Osmania University"). This leaves one entry per university for the
 * university picker; the college picker still lists them all.
 */
type Row = string[]; // name, city, country code, university flag

const UNIVERSITY = /universit|vidyapeeth|vidyapith|vidyalaya/;
const UNIVERSITY_OR_INSTITUTE = /universit|vidyapeeth|vidyapith|vidyalaya|(?!^)\binstitute of (?:technology|science)|\b(?:iit|nit|iiit)\b/;
const PART = /\b(?:faculty|faculties|department|dept|division|school|schools|college|colleges|institute|centre|center|academy|hospital|library)\b/;
/** "College of Nursing, …": a name that opens with the part. */
const OPENS_WITH_PART = /^(?:the )?(?:university |post ?graduate )?(?:faculty|department|dept|division|school|college|institute|centre|center)\b/;
/** Clearly a part, even when its university isn't in the list under that name. */
const ALWAYS_PART =
  /(?:universit\w*|vidyapeeth) (?:.* )?(?:faculty|faculties|department|dept)\b|^(?:the )?(?:faculty|department|dept) (?:of|for) .*universit|\w (?:university|vidyapeeth) (?:\w+ )?(?:school|college|institute|centre|center|division) (?:of|for)\b|^university school\b/;
/** "University College of Law, Guntur": in India, a college run by a university. Elsewhere it can be a university (London, Cork). UVCE in Bengaluru became one in 2022. */
const INDIAN_UNIVERSITY_COLLEGE = /^university (?!of\b|for\b|visvesvaraya college of engineering$)/;
/** The university's own name, as written in front of the part: "Jain University" in "Jain University Faculty of Law". */
const OWN_NAME = /^(.+?\b(?:University|Vidyapeeth)\b\)?(?: of .+?)?)[\s,–-]+(?:University )?(?:Faculty|Faculties|Department|Dept|School|College|Institute|Centre|Center|Division)\b/i;

export function universitiesOnly(rows: Row[], normalize: (s: string) => string): Row[] {
  const key = (name: string, cc: string) => `${name}|${cc}`;
  const all = rows.filter((r) => r[3] === "1").map((row) => ({ raw: row[0]!, name: normalize(row[0]!), cc: row[2]!, row }));
  const names = new Set(all.map((u) => key(u.name, u.cc)));

  // Universities the list has only through their parts ("Jain University Faculty of Law").
  const unlisted = new Map<string, { own: string; name: string; cc: string }>();
  for (const u of all) {
    if (!ALWAYS_PART.test(u.name)) continue;
    const own = u.raw.match(OWN_NAME)?.[1]?.replace(/(\bUniversity\b.*)\s+University$/i, "$1"); // "… University Chennai University College"
    const name = own ? normalize(own) : "";
    if (own && name.includes(" ") && name !== "inter university" && !names.has(key(name, u.cc))) unlisted.set(key(name, u.cc), { own, name, cc: u.cc });
  }
  const isUniversity = (name: string, cc: string) => names.has(key(name, cc)) || unlisted.has(key(name, cc));

  const isPart = (raw: string, name: string, cc: string) => {
    if (ALWAYS_PART.test(name) || (cc === "IN" && INDIAN_UNIVERSITY_COLLEGE.test(name))) return true;
    const words = name.split(" ");
    for (let i = words.length - 1; i > 1; i--) {
      const owner = words.slice(0, i).join(" ");
      if (isUniversity(owner, cc) && UNIVERSITY_OR_INSTITUTE.test(owner) && PART.test(words.slice(i).join(" "))) return true;
    }
    if (OPENS_WITH_PART.test(name)) {
      for (let i = 1; i < words.length - 1; i++) {
        const owner = words.slice(i).join(" ");
        if (isUniversity(owner, cc) && UNIVERSITY.test(owner)) return true;
      }
    }
    const comma = raw.lastIndexOf(","); // "Hindu College, University of Delhi"
    if (comma < 1) return false;
    const owner = normalize(raw.slice(comma + 1));
    return owner.includes(" ") && isUniversity(owner, cc) && UNIVERSITY.test(owner) && PART.test(normalize(raw.slice(0, comma)));
  };

  const kept = all.filter((u) => !isPart(u.raw, u.name, u.cc));
  // Add the unlisted ones under their own name, unless the list has them in another form
  // ("University of Lucknow" for "Lucknow University", "Mahatma Gandhi University, Kerala").
  const known = new Set<string>();
  for (const u of kept) {
    const words = u.name.split(" ");
    for (let i = 2; i <= words.length; i++) known.add(key(words.slice(0, i).join(" "), u.cc));
  }
  const added = [...unlisted.values()].filter(({ name, cc }) => !known.has(key(name, cc)) && !known.has(key(`university of ${name.replace(/ university$/, "")}`, cc)));
  return [...kept.map((u) => u.row), ...added.map(({ own, cc }) => [own, "", cc, "1"])];
}
