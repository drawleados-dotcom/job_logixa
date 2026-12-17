import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { registerAccount } from "@/lib/auth/service";
import { updateAcademic } from "@/lib/services/student";
import { decideInstitutionName, searchApprovedInstitutions } from "@/lib/services/institutions";
import { isListedInstitution } from "@/lib/places";
import { actor, makeAdmin, resetDb, studentRegistration } from "./helpers";

let admin: Actor;

beforeAll(async () => {
  await resetDb();
  admin = await makeAdmin();
});

async function signUp(name: string, email: string, over: Record<string, unknown>) {
  const { user } = await registerAccount(studentRegistration(name, email, over), { skipEmail: true });
  return actor(user.id);
}
const profileOf = (a: Actor) => db.studentProfile.findUniqueOrThrow({ where: { userId: a.id } });
const entry = (kind: "COLLEGE" | "UNIVERSITY", name: string) => db.institutionName.findFirstOrThrow({ where: { kind, name } });

describe("College and university names that aren't in the list", () => {
  it("knows the world list, whatever the case and punctuation", () => {
    expect(isListedInstitution("psg college of technology")).toBe(true);
    expect(isListedInstitution("Anna University")).toBe(true);
    expect(isListedInstitution("Sri Imaginary College of Arts")).toBe(false);
  });

  it("keeps a listed name, and sends an unlisted one to the admins while the account works", async () => {
    const listed = await signUp("Kavya Rao", "kavya@names.test", { collegeName: "PSG College of Technology", university: "Anna University" });
    expect(await profileOf(listed)).toMatchObject({ collegeName: "PSG College of Technology", collegeNameReview: null, university: "Anna University", universityReview: null });

    const s = await signUp("Arjun Nair", "arjun@names.test", { collegeName: "Sri Imaginary College of Arts", university: "Imaginary Vidyapeeth" });
    expect(await profileOf(s)).toMatchObject({ collegeNameReview: "PENDING", universityReview: "PENDING" });
    expect(await entry("COLLEGE", "Sri Imaginary College of Arts")).toMatchObject({ status: "PENDING", requestedById: s.id, spellings: ["Sri Imaginary College of Arts"] });
    expect(await db.notification.count({ where: { userId: admin.id, type: "institution.submitted" } })).toBe(2);
    expect(await db.user.findUniqueOrThrow({ where: { id: s.id } })).toMatchObject({ status: "ACTIVE" });
  });

  it("shares one entry between spellings that differ only in case or punctuation", async () => {
    const s = await signUp("Meena Iyer", "meena@names.test", { collegeName: "sri imaginary college of arts." });
    expect(await profileOf(s)).toMatchObject({ collegeNameReview: "PENDING" });
    expect((await entry("COLLEGE", "Sri Imaginary College of Arts")).spellings).toEqual(["Sri Imaginary College of Arts", "sri imaginary college of arts."]);
    expect(await db.institutionName.count({ where: { kind: "COLLEGE" } })).toBe(1);
  });

  it("approves under the right spelling: every student who typed it gets that name, and it joins the search", async () => {
    const e = await entry("COLLEGE", "Sri Imaginary College of Arts");
    const r = await decideInstitutionName(admin, e.id, { action: "approve", name: "Sri Imaginary College of Arts & Science" });
    expect(r.students).toBe(2);
    for (const email of ["arjun@names.test", "meena@names.test"]) {
      const p = await db.studentProfile.findFirstOrThrow({ where: { user: { email } } });
      expect(p).toMatchObject({ collegeName: "Sri Imaginary College of Arts & Science", collegeNameReview: null });
    }
    expect(await db.institutionName.findUniqueOrThrow({ where: { id: e.id } })).toMatchObject({ status: "REPLACED", replacement: "Sri Imaginary College of Arts & Science" });
    expect((await searchApprovedInstitutions("COLLEGE", "imaginary college", 8)).map((p) => p.name)).toEqual(["Sri Imaginary College of Arts & Science"]);
    // A later student typing either spelling gets the approved name straight away.
    const later = await signUp("Ravi Kumar", "ravi@names.test", { collegeName: "Sri Imaginary College of Arts" });
    expect(await profileOf(later)).toMatchObject({ collegeName: "Sri Imaginary College of Arts & Science", collegeNameReview: null });
  });

  it("fixes a name to a listed one, and only to a listed one", async () => {
    const s = await signUp("Divya S", "divya@names.test", { collegeName: "PSG Tech Coimbatore" });
    const e = await entry("COLLEGE", "PSG Tech Coimbatore");
    await expect(decideInstitutionName(admin, e.id, { action: "replace", name: "Some Unlisted Place" })).rejects.toThrow(/isn't in the list/);
    await decideInstitutionName(admin, e.id, { action: "replace", name: "PSG College of Technology" });
    expect(await profileOf(s)).toMatchObject({ collegeName: "PSG College of Technology", collegeNameReview: null });
    expect(await db.notification.findFirst({ where: { userId: s.id, type: "institution.replaced" } })).toBeTruthy();
  });

  it("rejects with a reason: the student is asked to choose again, and choosing a listed name clears it", async () => {
    const s = await signUp("Fake Name", "fake@names.test", { collegeName: "asdf qwerty" });
    const e = await entry("COLLEGE", "asdf qwerty");
    await expect(decideInstitutionName(admin, e.id, { action: "reject" })).rejects.toThrow(/reason/);
    await decideInstitutionName(admin, e.id, { action: "reject", note: "Not a real college" });
    expect(await profileOf(s)).toMatchObject({ collegeName: "asdf qwerty", collegeNameReview: "REJECTED" });
    expect((await db.notification.findFirstOrThrow({ where: { userId: s.id, type: "institution.rejected" } })).body).toContain("Not a real college.");

    // The same name typed again stays rejected; a listed one is fine.
    await updateAcademic(s, { collegeName: "asdf qwerty" });
    expect(await profileOf(s)).toMatchObject({ collegeNameReview: "REJECTED" });
    await updateAcademic(s, { collegeName: "PSG College of Technology" });
    expect(await profileOf(s)).toMatchObject({ collegeName: "PSG College of Technology", collegeNameReview: null });
  });

  it("is for admins only", async () => {
    const s = await signUp("Nosy Student", "nosy@names.test", { collegeName: "Another Unlisted College" });
    const e = await entry("COLLEGE", "Another Unlisted College");
    await expect(decideInstitutionName(s, e.id, { action: "approve" })).rejects.toThrow(/Admin access/);
  });
});
