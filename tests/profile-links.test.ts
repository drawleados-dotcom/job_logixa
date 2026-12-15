import { describe, expect, it } from "vitest";
import { codingHandle, codingLink, profileLinks } from "@/lib/profile-links";

describe("Profile links", () => {
  it("reads the username from HackerRank and LeetCode profile URLs only", () => {
    expect(codingHandle("LeetCode", "https://leetcode.com/u/asha/")).toBe("asha");
    expect(codingHandle("LeetCode", "https://leetcode.com/asha")).toBe("asha");
    expect(codingHandle("HackerRank", "https://www.hackerrank.com/profile/asha_r?hr_r=1")).toBe("asha_r");
    expect(codingHandle("HackerRank", "https://www.hackerrank.com/asha_r")).toBe("asha_r");
    for (const u of ["https://leetcode.com/", "https://leetcode.com/u/", "https://leetcode.com/problems/two-sum", "https://notleetcode.com/u/asha", "leetcode.com/u/asha"]) expect(codingHandle("LeetCode", u)).toBeNull();
    expect(codingHandle("HackerRank", "https://www.hackerrank.com/domains/sql")).toBeNull();
  });

  it("makes a link from the username when a coding profile has no usable URL", () => {
    expect(codingLink([{ platform: "LeetCode", handle: "asha", url: null }], "LeetCode")).toBe("https://leetcode.com/u/asha");
    expect(codingLink([{ platform: "LeetCode", handle: "asha", url: "https://example.com" }], "LeetCode")).toBe("https://leetcode.com/u/asha");
    expect(codingLink([], "HackerRank")).toBeNull();
  });

  it("lists the six links in order; the portfolio falls back to the published Logixa one", () => {
    const p = { githubUrl: "https://github.com/asha", websiteUrl: null, codingProfiles: [], portfolioPublished: true, portfolioSlug: "asha" };
    expect(profileLinks(p).map((l) => [l.label, l.url])).toEqual([
      ["GitHub", "https://github.com/asha"], ["HackerRank", null], ["LeetCode", null], ["LinkedIn", null], ["Facebook", null], ["Portfolio", "/p/asha"],
    ]);
    expect(profileLinks({ ...p, websiteUrl: "https://asha.dev" })[5]!.url).toBe("https://asha.dev");
    expect(profileLinks({ ...p, portfolioPublished: false })[5]!.url).toBeNull();
  });
});
