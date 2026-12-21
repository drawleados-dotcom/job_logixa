import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Clicks inside a portal update the page in place: nothing in it may reload the whole page. */
const PORTALS = ["student", "company", "college", "admin"];
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith(".tsx") ? [join(dir, f.name)] : []));
const code = [...PORTALS.flatMap((p) => files(join("src/app", p))), ...files("src/components/app")].map((file) => ({ file, text: readFileSync(file, "utf8") }));

describe("The portals update in place", () => {
  it.each(PORTALS)("%s has no loading.tsx, which blanks the page and leaves query links stuck", (p) => {
    expect(files(join("src/app", p)).filter((f) => f.endsWith("loading.tsx"))).toEqual([]);
    expect(existsSync(join("src/app", p, "layout.tsx"))).toBe(true);
  });

  it("filters and searches use QueryForm, not a form the browser submits", () => {
    const plain = code.flatMap(({ file, text }) => [...text.matchAll(/<form\b[\s\S]{0,400}/g)].filter((m) => !/onSubmit=|action=\{[a-zA-Z]+Action\}/.test(m[0])).map(() => file));
    expect(plain).toEqual([]);
  });

  it("links to portal pages are Next.js links", () => {
    const plain = code.filter(({ text }) => /<a [^>]*href=(\{`|")\/(student|company|college|admin)\b/.test(text)).map((c) => c.file);
    expect(plain).toEqual([]);
  });
});
