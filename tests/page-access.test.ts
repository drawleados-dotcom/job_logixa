import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Next.js doesn't render a portal's layout again on a click from page to page, so the layout's sign-in
 * check protects nothing on its own: a page without its own would show its data to anyone, or crash when
 * the session has ended.
 */
const PORTALS = { student: "STUDENT", company: "COMPANY", college: "COLLEGE", admin: "SUPER_ADMIN" } as const;
const pages = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? pages(join(dir, f.name)) : f.name === "page.tsx" ? [join(dir, f.name)] : []));
/** Pages that only send the visitor on to another page. */
const onlyRedirects = (code: string) => /\{\s*redirect\("[^"]+"\);\s*\}\s*$/.test(code) && !code.includes("@/lib/");

describe.each(Object.entries(PORTALS))("Pages of the %s portal", (portal, role) => {
  it.each(pages(join("src/app", portal)))("%s checks who is signed in", (file) => {
    const code = readFileSync(file, "utf8");
    if (onlyRedirects(code)) return;
    expect(code.includes(`requirePortal("${role}")`) || (portal === "admin" && code.includes("requireSuperAdminPage()"))).toBe(true);
    expect(code).not.toContain("getActor(");
  });
});
