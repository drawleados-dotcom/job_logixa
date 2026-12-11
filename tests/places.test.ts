import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { registerAccount } from "@/lib/auth/service";
import { listCountries, searchPlaces } from "@/lib/places";
import { registerSchema } from "@/lib/validation/auth";
import { PASSWORD, resetDb } from "./helpers";

describe("World place lists (sign-up, profile, job preferences)", () => {
  it("finds cities by name, by older spellings and by city + state", () => {
    expect(searchPlaces("city", "chennai")[0]).toMatchObject({ name: "Chennai", state: "Tamil Nadu", country: "India", cc: "IN" });
    expect(searchPlaces("city", "Bangalore")[0]?.name).toBe("Bengaluru");
    expect(searchPlaces("city", "bombay")[0]?.name).toBe("Mumbai");
    expect(searchPlaces("city", "salem tamil nadu")[0]).toMatchObject({ name: "Salem", state: "Tamil Nadu" });
    expect(searchPlaces("city", "london", { preferCountry: "GB" })[0]).toMatchObject({ name: "London", country: "United Kingdom" });
    expect(searchPlaces("city", "São Paulo")[0]?.name).toBe("São Paulo");
  });

  it("lists colleges worldwide with their city, and universities on their own", () => {
    const psg = searchPlaces("college", "psg college of technology")[0];
    expect(psg).toMatchObject({ name: "PSG College of Technology", city: "Coimbatore", country: "India" });
    expect(psg?.label).toBe("PSG College of Technology — Coimbatore, India");
    expect(searchPlaces("college", "anna university chennai").map((p) => p.name)).toContain("Anna University, Chennai");
    expect(searchPlaces("college", "harvard university").map((p) => p.country)).toContain("United States");
    const universities = searchPlaces("university", "anna", { limit: 20 });
    expect(universities.map((u) => u.name)).toContain("Anna University");
    expect(universities.every((u) => /universit|institute|vidyapeeth|vishwavidyalaya|\biit\b|\bnit\b/i.test(u.name))).toBe(true);
  });

  it("needs two characters and caps the number of results", () => {
    expect(searchPlaces("city", "c")).toEqual([]);
    expect(searchPlaces("city", "san", { limit: 5 })).toHaveLength(5);
  });

  it("lists every country for the address step", () => {
    const names = listCountries().map((c) => c.name);
    expect(names).toContain("India");
    expect(names.length).toBeGreaterThan(200);
  });
});

describe("Student sign-up in three steps", () => {
  beforeAll(resetDb);

  const student = {
    name: "Asha Kumar", email: "asha@student.test", password: PASSWORD, accountType: "STUDENT" as const,
    phone: "+91 97412 35680", dateOfBirth: "2004-05-17", gender: "Female",
    collegeName: "PSG College of Technology", collegeCity: "Coimbatore, Tamil Nadu, India", university: "Anna University",
    degree: "B.E.", branch: "Computer Science", graduationYear: 2027, rollNumber: "21CS001",
    addressLine: "12 Race Course Road", city: "Coimbatore", state: "Tamil Nadu", pincode: "641018", country: "India",
  };

  it("reports every missing field of a step, even before the terms are accepted", () => {
    const r = registerSchema.safeParse({ name: "Asha", email: "asha@student.test", password: PASSWORD, accountType: "STUDENT" });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["phone", "collegeId", "degree", "city", "acceptTerms"]));
    expect(registerSchema.safeParse({ ...student, dateOfBirth: "2999-01-01", acceptTerms: true }).error?.issues.map((i) => i.path[0])).toEqual(["dateOfBirth"]);
  });

  it("saves the university, college location, date of birth and gender", async () => {
    await expect(registerAccount({ ...student })).rejects.toThrow();
    const { user } = await registerAccount({ ...student, acceptTerms: true });
    const p = await db.studentProfile.findUniqueOrThrow({ where: { userId: user.id } });
    expect(p).toMatchObject({ collegeName: "PSG College of Technology", collegeCity: "Coimbatore, Tamil Nadu, India", university: "Anna University", gender: "Female", city: "Coimbatore", state: "Tamil Nadu" });
    expect(p.dateOfBirth?.toISOString().slice(0, 10)).toBe("2004-05-17");
  });
});
