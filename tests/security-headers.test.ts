import { describe, expect, it } from "vitest";
import config from "../next.config";

describe("Security headers", () => {
  it("cover every page, and let only our own pages frame a file preview", async () => {
    const rules = await config.headers!();
    const of = (source: string) => Object.fromEntries(rules.find((r) => r.source === source)!.headers.map((h) => [h.key, h.value]));
    const all = of("/:path*");
    expect(all["Strict-Transport-Security"]).toMatch(/^max-age=\d+$/);
    expect(all["X-Content-Type-Options"]).toBe("nosniff");
    expect(all["X-Frame-Options"]).toBe("DENY");
    expect(all["Content-Security-Policy-Report-Only"]).toContain("frame-ancestors 'none'");
    expect(all["Content-Security-Policy"]).toBeUndefined(); // reports only, for now
    expect(of("/api/files")["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(rules.findIndex((r) => r.source === "/api/files")).toBeGreaterThan(rules.findIndex((r) => r.source === "/:path*")); // the later rule wins
  });
});
