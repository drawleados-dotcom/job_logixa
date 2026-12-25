import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { acceptAccountInvite } from "@/lib/auth/service";
import { sha256 } from "@/lib/crypto";
import { fetchGoogleSheetRows, googleSheetCsvUrl, parseSpreadsheetFile } from "@/lib/spreadsheet";
import { importOrganizations } from "@/lib/services/org-import";
import { landingPath } from "@/lib/redirects";
import { makeAdmin, makeCollege, resetDb } from "./helpers";

let admin: Actor, college: Actor;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
  college = await makeCollege(admin, "Existing Institute", "tpo@existing.test");
});
afterEach(() => vi.unstubAllGlobals());

describe("Google Sheets links", () => {
  it("builds the CSV export address, keeping the tab", () => {
    expect(googleSheetCsvUrl("https://docs.google.com/spreadsheets/d/1AbC-d_9/edit?usp=sharing")).toBe("https://docs.google.com/spreadsheets/d/1AbC-d_9/export?format=csv");
    expect(googleSheetCsvUrl("https://docs.google.com/spreadsheets/d/1AbC/edit#gid=123")).toBe("https://docs.google.com/spreadsheets/d/1AbC/export?format=csv&gid=123");
    expect(googleSheetCsvUrl("https://docs.google.com/spreadsheets/d/e/2PACX-1v/pubhtml?gid=7")).toBe("https://docs.google.com/spreadsheets/d/e/2PACX-1v/pub?output=csv&gid=7");
  });

  it("refuses anything that is not a Google Sheet", () => {
    expect(() => googleSheetCsvUrl("https://evil.test/spreadsheets/d/1AbC")).toThrow(/Only Google Sheets/);
    expect(() => googleSheetCsvUrl("http://docs.google.com/spreadsheets/d/1AbC")).toThrow(/Only Google Sheets/);
    expect(() => googleSheetCsvUrl("https://docs.google.com/document/d/1AbC/edit")).toThrow(/not a Google Sheets link/);
    expect(() => googleSheetCsvUrl("not a link")).toThrow(/full Google Sheets link/);
  });

  it("reads a shared sheet, and explains how to share a private one", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Company Name,Email\nAcme,hr@acme.test\n", { headers: { "content-type": "text/csv" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchGoogleSheetRows("https://docs.google.com/spreadsheets/d/1AbC/edit")).resolves.toEqual([{ "Company Name": "Acme", Email: "hr@acme.test" }]);
    expect(fetchMock.mock.calls[0]![0]).toBe("https://docs.google.com/spreadsheets/d/1AbC/export?format=csv");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>Sign in</html>", { headers: { "content-type": "text/html; charset=utf-8" } })));
    await expect(fetchGoogleSheetRows("https://docs.google.com/spreadsheets/d/1AbC/edit")).rejects.toThrow(/Anyone with the link/);
  });
});

describe("Super Admin import of companies and colleges", () => {
  it("creates companies with an invited owner, and reports bad and duplicate rows", async () => {
    const csv = [
      "Company Name,E-mail,Contact Name,Website,Industry,Company Size,City,Country,HR Email",
      "Acme Software,HR@Acme.test,Priya Sharma,acme.test,Software,51-200,Bengaluru,India,talent@acme.test",
      "Beta Labs,beta@beta.test,,,Biotech,11-50,Pune,India,",
      "No Email Co,,,,,,,,",
      "Gamma,not-an-email,,,,,,,",
      "Delta,hr@acme.test,,,,,,,",
      "acme software,other@acme.test,,,,,,,",
      "Bad Site,bad@site.test,,http://exa mple,,,,,",
    ].join("\n");
    const rows = await parseSpreadsheetFile(Buffer.from(csv), "companies.csv");
    const res = await importOrganizations(admin, "COMPANY", rows, { status: "VERIFIED", sendInvites: true });

    expect(res).toMatchObject({ total: 7, created: 2 });
    expect(res.skipped).toEqual([{ row: 7, name: "acme software", reason: "A company with this name already exists" }]);
    expect(res.failed.map((f) => f.row)).toEqual([4, 5, 6, 8]);
    expect(res.failed[0]!.error).toMatch(/email is required/);
    expect(res.failed[1]!.error).toMatch(/email is not a valid email/);
    expect(res.failed[2]!.error).toMatch(/used by an earlier row/);
    expect(res.failed[3]!.error).toMatch(/website is not a valid web address/);

    const acme = await db.organization.findFirstOrThrow({ where: { name: "Acme Software" }, include: { members: { include: { user: true } }, subscription: true } });
    expect(acme).toMatchObject({ type: "COMPANY", status: "VERIFIED", officialEmail: "hr@acme.test", website: "https://acme.test", industry: "Software", companySize: "51-200", city: "Bengaluru", hrContactEmail: "talent@acme.test" });
    expect(acme.verifiedAt).toBeTruthy();
    expect(acme.subscription?.plan).toBe("FREE");
    expect(acme.members).toHaveLength(1);
    expect(acme.members[0]).toMatchObject({ role: "OWNER", user: { email: "hr@acme.test", name: "Priya Sharma", role: "COMPANY", status: "INVITED", onboardedAt: null } });

    // The owner activates from the emailed link, then lands on onboarding to check the imported profile.
    const owner = acme.members[0]!.user;
    const t = await db.verificationToken.findFirstOrThrow({ where: { userId: owner.id, type: "ACCOUNT_INVITE" } });
    const raw = "known-raw-token-for-org-import";
    await db.verificationToken.update({ where: { id: t.id }, data: { tokenHash: sha256(raw) } });
    const activated = await acceptAccountInvite(raw, "Priya Sharma", "Priya@1234");
    expect(activated.status).toBe("ACTIVE");
    expect(landingPath(activated)).toBe("/onboarding");

    // The owner name falls back to the organization's name.
    expect((await db.user.findUniqueOrThrow({ where: { email: "beta@beta.test" } })).name).toBe("Beta Labs");
  });

  it("imports colleges as pending, skips existing ones and refuses an email that already has an account", async () => {
    const rows = [
      { "College Name": "Sunrise Institute", Email: "tpo@sunrise.test", "Placement Officer": "Ravi Kumar", "Established Year": "1998", University: "Anna University" },
      { "College Name": "Existing Institute", Email: "x@existing.test" },
      { "College Name": "Taken Email College", Email: "tpo@existing.test" },
      { "College Name": "Bad Year College", Email: "year@college.test", "Established Year": "long ago" },
    ];
    const res = await importOrganizations(admin, "COLLEGE", rows, { status: "PENDING", sendInvites: false });
    expect(res.created).toBe(1);
    expect(res.skipped.map((s) => s.row)).toEqual([3]);
    expect(res.failed.map((f) => [f.row, f.error])).toEqual([[4, "tpo@existing.test already has a Talentsphere account"], [5, "established year must be a year"]]);

    const sunrise = await db.organization.findFirstOrThrow({ where: { name: "Sunrise Institute" }, include: { members: { include: { user: true } } } });
    expect(sunrise).toMatchObject({ type: "COLLEGE", status: "PENDING", verifiedAt: null, establishedYear: 1998, placementOfficer: "Ravi Kumar", universityAffiliation: "Anna University" });
    expect(sunrise.members[0]!.user).toMatchObject({ role: "COLLEGE", name: "Ravi Kumar", status: "INVITED" });
    expect(await db.verificationToken.count({ where: { userId: sunrise.members[0]!.userId } })).toBe(0); // no invite sent
  });

  it("needs the name and email columns, and a Super Admin", async () => {
    await expect(importOrganizations(admin, "COMPANY", [{ Title: "x" }], { status: "VERIFIED", sendInvites: false })).rejects.toThrow(/Company Name/);
    await expect(importOrganizations(admin, "COMPANY", [], { status: "VERIFIED", sendInvites: false })).rejects.toThrow(/no data rows/);
    await expect(importOrganizations(college, "COMPANY", [{ "Company Name": "Nope", Email: "n@nope.test" }], { status: "VERIFIED", sendInvites: false })).rejects.toThrow(/Super Admin/);
  });
});
