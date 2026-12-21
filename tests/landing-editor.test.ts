import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { DEFAULT_LANDING, landingMenu, MOVABLE, parseLanding, resolveLanding, visibleSections, type LandingContent } from "@/lib/landing/schema";
import { discardLandingDraft, getLanding, getLandingDraft, landingHistory, publishLanding, restoreLanding, saveLandingDraft } from "@/lib/services/landing";
import { makeAdmin, makeStudent, resetDb } from "./helpers";

const copy = () => structuredClone(DEFAULT_LANDING) as LandingContent;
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

  it("rejects script links and images from elsewhere", () => {
    const link = copy() as any;
    const key = Object.keys(link.sections.home).find((k) => /href|link/i.test(k));
    if (key) { link.sections.home[key] = "javascript:alert(1)"; expect(parseLanding(link).ok).toBe(false); }
    const image = copy() as any;
    const [section, field] = Object.entries(image.sections).flatMap(([s, v]) => Object.entries(v as object).filter(([, x]) => x && typeof x === "object" && "src" in x).map(([f]) => [s, f]))[0]!;
    image.sections[section!][field!].src = "https://tracker.example/x.png";
    expect(parseLanding(image).ok).toBe(false);
  });

  it("fills in sections a stored version doesn't have", () => {
    const old = copy() as any;
    old.order = old.order.slice(0, 3);
    delete old.sections.corporates;
    const c = resolveLanding(old);
    expect([...c.order].sort()).toEqual([...MOVABLE].sort());
    expect(c.sections.corporates).toEqual(DEFAULT_LANDING.sections.corporates);
  });

  it("gives audience cards saved before they had photos the built-in ones, and keeps their own wording", () => {
    const old = copy() as any;
    for (const card of old.sections.home.cards) { delete card.image; card.eyebrow = "I'm here"; card.text = ""; }
    const cards = resolveLanding(old).sections.home.cards;
    expect(cards.map((c) => c.image)).toEqual(DEFAULT_LANDING.sections.home.cards.map((c) => c.image));
    expect(cards.every((c) => c.eyebrow === "I'm here" && c.text === "")).toBe(true);
  });
});

describe("draft, publish, restore", () => {
  it("shows visitors a change only once it is published", async () => {
    const c = copy();
    c.hidden = ["industries"];
    await saveLandingDraft(admin, c);
    expect((await getLanding()).hidden).toEqual([]);
    expect((await getLandingDraft(admin)).hidden).toEqual(["industries"]);
    await publishLanding(admin, c, "Hide industries");
    expect((await getLanding()).hidden).toEqual(["industries"]);
    expect((await landingHistory(admin)).draft).toBeNull();
  });

  it("restores an earlier version as a new one and keeps the draft", async () => {
    const first = (await landingHistory(admin)).versions[0]!;
    await publishLanding(admin, copy());
    const c = copy(); c.hidden = ["corporates"];
    await saveLandingDraft(admin, c);
    await restoreLanding(admin, first.id);
    expect((await getLanding()).hidden).toEqual(["industries"]);
    const h = await landingHistory(admin);
    expect(h.versions).toHaveLength(3);
    expect(h.draft).not.toBeNull();
    await discardLandingDraft(admin);
    expect((await getLandingDraft(admin)).hidden).toEqual(["industries"]);
    expect(await db.auditLog.count({ where: { entityType: "LandingPage" } })).toBeGreaterThanOrEqual(5);
  });

  it("is for admins only", async () => {
    await expect(saveLandingDraft(student, copy())).rejects.toThrow();
    await expect(publishLanding(null, copy())).rejects.toThrow();
    await expect(landingHistory(student)).rejects.toThrow();
  });
});
