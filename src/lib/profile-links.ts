import { isFacebookUrl, isGitHubUrl, isHttpUrl, isLinkedInUrl, onHost } from "./profile-strength";

/** A coding platform's public profile page for a username. */
export const CODING_URL: Record<string, (h: string) => string> = {
  LeetCode: (h) => `https://leetcode.com/u/${h}`, Codeforces: (h) => `https://codeforces.com/profile/${h}`, CodeChef: (h) => `https://www.codechef.com/users/${h}`,
  HackerRank: (h) => `https://www.hackerrank.com/profile/${h}`, HackerEarth: (h) => `https://www.hackerearth.com/@${h}`, GeeksforGeeks: (h) => `https://www.geeksforgeeks.org/user/${h}`,
  AtCoder: (h) => `https://atcoder.jp/users/${h}`, Kaggle: (h) => `https://www.kaggle.com/${h}`,
};

type Coding = { platform: string; handle: string; url: string | null; rating: number | null };

/**
 * HackerRank and LeetCode links are the student's coding profiles, so the Links dialog and the
 * Coding profiles section always show the same thing. These are the Links dialog's field names.
 */
export const CODING_LINKS = { hackerrankUrl: "HackerRank", leetcodeUrl: "LeetCode" } as const;
export type CodingLinkField = keyof typeof CODING_LINKS;
type CodingLinkPlatform = (typeof CODING_LINKS)[CodingLinkField];

const CODING_LINK: Record<CodingLinkPlatform, { host: string; prefix: RegExp; notUsers: string[] }> = {
  HackerRank: { host: "hackerrank.com", prefix: /^\/profile\//i, notUsers: ["profile", "domains", "contests", "challenges", "dashboard", "skills-verification", "certificates", "leaderboard"] },
  LeetCode: { host: "leetcode.com", prefix: /^\/u\//i, notUsers: ["u", "problems", "problemset", "contest", "discuss", "explore", "profile", "studyplan", "accounts", "tag", "company"] },
};

/** The username in a HackerRank or LeetCode profile URL (with or without /profile/ or /u/), or null. */
export function codingHandle(platform: CodingLinkPlatform, url: string): string | null {
  const { host, prefix, notUsers } = CODING_LINK[platform];
  if (!isHttpUrl(url) || !onHost(url, host)) return null;
  const path = new URL(url).pathname;
  const handle = path.replace(prefix, "/").split("/")[1] ?? "";
  if (!/^[\w.-]{1,60}$/.test(handle)) return null;
  return !prefix.test(path) && notUsers.includes(handle.toLowerCase()) ? null : handle;
}

/** The link shown for a platform: the saved URL, or one made from the username. */
export function codingLink(profiles: Pick<Coding, "platform" | "handle" | "url">[], platform: CodingLinkPlatform): string | null {
  const c = profiles.find((x) => x.platform === platform);
  if (!c) return null;
  return c.url && codingHandle(platform, c.url) ? c.url : CODING_URL[platform]!(encodeURIComponent(c.handle));
}

/** Coding profiles with one platform's link set or (url null) removed. The rating stays while the username does. */
export function withCodingLink(profiles: Coding[], platform: CodingLinkPlatform, url: string | null): Coding[] {
  const i = profiles.findIndex((x) => x.platform === platform);
  if (!url) return profiles.filter((_, n) => n !== i);
  const handle = codingHandle(platform, url);
  if (!handle) return profiles;
  const old = profiles[i];
  const next = { platform, handle, url, rating: old?.handle.toLowerCase() === handle.toLowerCase() ? old.rating : null };
  return old ? profiles.map((x, n) => (n === i ? next : x)) : [...profiles, next];
}

export type ProfileLinkId = "github" | "hackerrank" | "leetcode" | "linkedin" | "facebook" | "portfolio";
export type ProfileLink = { id: ProfileLinkId; label: string; url: string | null };

/** The six profile links in display order; one that is missing or not valid has no url. Portfolio falls back to the published Logixa one. */
export function profileLinks(p: {
  githubUrl?: string | null; linkedinUrl?: string | null; facebookUrl?: string | null; websiteUrl?: string | null;
  codingProfiles: Coding[]; portfolioPublished?: boolean; portfolioSlug?: string | null;
}): ProfileLink[] {
  const valid = (v: string | null | undefined, ok: (v: string) => boolean) => (v && ok(v) ? v : null);
  return [
    { id: "github", label: "GitHub", url: valid(p.githubUrl, isGitHubUrl) },
    { id: "hackerrank", label: "HackerRank", url: codingLink(p.codingProfiles, "HackerRank") },
    { id: "leetcode", label: "LeetCode", url: codingLink(p.codingProfiles, "LeetCode") },
    { id: "linkedin", label: "LinkedIn", url: valid(p.linkedinUrl, isLinkedInUrl) },
    { id: "facebook", label: "Facebook", url: valid(p.facebookUrl, isFacebookUrl) },
    { id: "portfolio", label: "Portfolio", url: valid(p.websiteUrl, isHttpUrl) ?? (p.portfolioPublished && p.portfolioSlug ? `/p/${p.portfolioSlug}` : null) },
  ];
}
