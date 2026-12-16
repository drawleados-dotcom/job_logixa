import { describe, expect, it } from "vitest";
import { findSkill, hasSkill, skillOptions } from "@/lib/skill-options";

const names = (q: string, chosen: string[] = []) => skillOptions(q, chosen).map((o) => o.name);

describe("Skill dropdown", () => {
  it("lists every technical skill and tool when nothing is typed, without soft skills", () => {
    expect(names("")).toEqual(expect.arrayContaining(["React", "MongoDB", "JavaScript", "Git"]));
    expect(names("")).not.toContain("Teamwork");
  });
  it("puts names that start with the text first and finds aliases", () => {
    expect(names("java")[0]).toBe("Java");
    expect(names("java")).toContain("JavaScript");
    expect(names("k8s")).toEqual(["Kubernetes"]);
    expect(names("zzz")).toEqual([]);
    expect(names("?")).toEqual([]);
  });
  it("leaves out skills already added, whatever their spelling", () => {
    const left = names("", ["Mongodb", "react.js", "java script"]);
    for (const n of ["MongoDB", "React", "JavaScript"]) expect(left).not.toContain(n);
    expect(left).toContain("Java");
  });
  it("keeps C++ and C# apart and recognises custom duplicates", () => {
    expect(findSkill("c++")?.name).toBe("C++");
    expect(findSkill("C#")?.name).toBe("C#");
    expect(findSkill("C")).toBeUndefined();
    expect(hasSkill(["COBOL"], "cobol")).toBe(true);
    expect(hasSkill(["COBOL"], "Java")).toBe(false);
  });
  it("marks tools as tools", () => {
    expect(findSkill("git")?.category).toBe("TOOL");
    expect(findSkill("react")?.category).toBe("TECHNICAL");
  });
});
