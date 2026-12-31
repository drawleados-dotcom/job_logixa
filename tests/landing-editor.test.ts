import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { DEFAULT_LANDING, landingMenu, MOVABLE, parseLanding, resolveLanding, visibleSections, type LandingContent } from "@/lib/landing/schema";
import { discardLandingDraft, getLanding, getLandingDraft, landingHistory, publishLanding, restoreLanding, saveLandingDraft } from "@/lib/services/landing";
import { makeAdmin, makeStudent, resetDb } from "./helpers";

const copy = () => structuredClone(DEFAULT_LANDING) as LandingContent;
const oldDesign = {
  order: ["home", "why", "who", "offer", "how", "industries", "training", "corporates"], hidden: ["corporates"],
  sections: {
    home: { menu: "Home", title: "One Platform.", highlight: "Infinite", cards: [{ title: "Learn, build &" }] },
    who: { menu: "Our ecosystem", title: "Who We Serve", text: "Three dedicated sections", cards: [{ icon: "graduation", title: "For Students", text: "Old", tag: "Learn." }] },
    footer: { ...DEFAULT_LANDING.sections.footer, text: "Our own words" },
  },
};
let admin: Actor, student: Actor;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  student = await makeStudent("Priya Sharma", "priya@landing.test");
});

describe("landing page content", () => {
  it("accepts the built-in page as it is", () => expect(parseLanding(DEFAULT_LANDING)).toMatchObject({ ok: true }));

  it("hides sections and keeps the chosen order, in the page and in the menu", () => {
    const c = copy();
    c.order = [...c.order].reverse();
    c.hidden = ["who"];
    const r = parseLanding(c);
    if (!r.ok) throw new Error(r.error);
    expect(visibleSections(r.content)).toEqual([...MOVABLE].reverse().filter((id) => id !== "who"));
    expect(landingMenu(r.content).map(([id]) => id)).not.toContain("who");
  });

  it("rejects script links, images from elsewhere and scores over 100, and names the place", () => {
    const link = copy();
    link.sections.who.cards[1]!.href = "javascript:alert(1)";
    expect(parseLanding(link)).toMatchObject({ ok: false, error: expect.stringContaining("Who we empower, audience 2") });
    const image = copy();
    image.sections.home.image.src = "https://tracker.example/x.png";
    expect(parseLanding(image).ok).toBe(false);
    const score = copy() as any;
    for (const value of [101, -1, 7.5, "", "80"]) {
      score.sections.intelligence.cards[0].value = value;
      expect(parseLanding(score)).toMatchObject({ ok: false, error: expect.stringContaining("whole number from 0 to 100") });
    }
  });

  it("checks every list of a section", () => {
    const c = copy();
    c.sections.home.services[3]!.title = "";
    expect(parseLanding(c)).toMatchObject({ ok: false, error: "Hero, service 4: Title can't be empty" });
  });

  it("fills in sections and fields a stored version doesn't have", () => {
    const old = copy() as any;
    old.order = old.order.slice(0, 3);
    delete old.sections.journey;
    for (const card of old.sections.home.cards) { delete card.image; card.title = "Mine"; }
    const c = resolveLanding(old);
    expect([...c.order].sort()).toEqual([...MOVABLE].sort());
    expect(c.sections.journey).toEqual(DEFAULT_LANDING.sections.journey);
    expect(c.sections.home.cards.map((x) => x.image)).toEqual(DEFAULT_LANDING.sections.home.cards.map((x) => x.image));
    expect(c.sections.home.cards.every((x) => x.title === "Mine")).toBe(true);
  });

  // What the live website has stored since before this design's words were editable
  it("takes only order, visibility, menu names and footer from a version of the old design", () => {
    const c = resolveLanding(oldDesign);
    expect(visibleSections(c)).toEqual(["home", "journey", "why", "who", "offer", "how", "intelligence"]);
    expect(c.sections.who).toEqual({ ...DEFAULT_LANDING.sections.who, menu: "Our ecosystem" });
    expect(c.sections.home).toEqual(DEFAULT_LANDING.sections.home);
    expect(c.sections.footer.text).toBe("Our own words");
    expect(parseLanding(c).ok).toBe(true);
    expect(visibleSections(resolveLanding({ ...oldDesign, hidden: ["how"] }))).not.toContain("intelligence");
  });

  it("asks an editor left open since the old design to reload", () => {
    expect(parseLanding(oldDesign)).toMatchObject({ ok: false, error: expect.stringContaining("Reload") });
  });
});

describe("draft, publish, restore", () => {
  it("shows visitors a change only once it is published", async () => {
    const c = copy();
    c.hidden = ["why"];
    await saveLandingDraft(admin, c);
    expect((await getLanding()).hidden).toEqual([]);
    expect((await getLandingDraft(admin)).hidden).toEqual(["why"]);
    await publishLanding(admin, c, "Hide why");
    expect((await getLanding()).hidden).toEqual(["why"]);
    expect((await landingHistory(admin)).draft).toBeNull();
    expect((await landingHistory(admin)).versions[0]!.oldDesign).toBe(false);
  });

  it("restores an earlier version as a new one and keeps the draft", async () => {
    const first = (await landingHistory(admin)).versions[0]!;
    await publishLanding(admin, copy());
    const c = copy(); c.hidden = ["offer"];
    await saveLandingDraft(admin, c);
    await restoreLanding(admin, first.id);
    expect((await getLanding()).hidden).toEqual(["why"]);
    const h = await landingHistory(admin);
    expect(h.versions).toHaveLength(3);
    expect(h.draft).not.toBeNull();
    await discardLandingDraft(admin);
    expect((await getLandingDraft(admin)).hidden).toEqual(["why"]);
    expect(await db.auditLog.count({ where: { entityType: "LandingPage" } })).toBeGreaterThanOrEqual(5);
  });

  it("is for admins only", async () => {
    await expect(saveLandingDraft(student, copy())).rejects.toThrow();
    await expect(publishLanding(null, copy())).rejects.toThrow();
    await expect(landingHistory(student)).rejects.toThrow();
  });
});
