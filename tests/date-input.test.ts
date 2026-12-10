import { describe, expect, it } from "vitest";
import { maskTypedDate, parseTypedDate, UNFINISHED_DATE } from "@/components/app/date-picker";
import { experienceSchema } from "@/lib/validation/student";

/** Types `keys` one at a time, the way the field sees them. */
function typeKeys(keys: string) {
  let text = "";
  for (const k of keys) text = maskTypedDate(text + k, true);
  return text;
}

describe("Typed dates", () => {
  it("shapes typing into dd-mm-yyyy", () => {
    expect(typeKeys("10122026")).toBe("10-12-2026");
    expect(typeKeys("10-12-2026")).toBe("10-12-2026");
    expect(typeKeys("1/2/2026")).toBe("1-2-2026");
    expect(typeKeys("05.06.2025")).toBe("05-06-2025");
    expect(typeKeys("10-12-202655")).toBe("10-12-2026"); // the year stops at 4 digits
    expect(typeKeys("ab10")).toBe("10-");
    // Deleting the dash it added doesn't bring it back
    expect(maskTypedDate("10", false)).toBe("10");
    // Pasted
    expect(maskTypedDate("10/12/2026", true)).toBe("10-12-2026");
  });

  it("reads only whole, real dates", () => {
    expect(parseTypedDate("10-12-2026")?.toDateString()).toBe(new Date(2026, 11, 10).toDateString());
    expect(parseTypedDate("1-2-2026")?.toDateString()).toBe(new Date(2026, 1, 1).toDateString());
    for (const bad of ["31-02-2026", "10-13-2026", "10-12-20", "10-12", "", "00-01-2026", "01-01-1800"]) expect(parseTypedDate(bad)).toBeNull();
  });

  it("a half-typed date fails validation with a clear message instead of being dropped", () => {
    const r = experienceSchema.safeParse({ company: "Acme", title: "Intern", startDate: UNFINISHED_DATE });
    expect(r.success).toBe(false);
    expect(r.error!.issues.find((i) => i.path[0] === "startDate")?.message).toBe("Enter a real date as dd-mm-yyyy");
    expect(experienceSchema.safeParse({ company: "Acme", title: "Intern", startDate: "2026-12-10" }).success).toBe(true);
    expect(experienceSchema.safeParse({ company: "Acme", title: "Intern", startDate: "" }).success).toBe(true);
  });
});
