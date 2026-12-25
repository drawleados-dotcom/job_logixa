import type { NextConfig } from "next";

/**
 * SKIP_BUILD_CHECKS=1 skips the lint and type-check `next build` normally runs. Deploy sets it to
 * release faster (deploy.yml), so run `npm run lint` and `npm run typecheck` yourself.
 */
const skipBuildChecks = process.env.SKIP_BUILD_CHECKS === "1";

const nextConfig: NextConfig = {
  output: "standalone",
  eslint: { ignoreDuringBuilds: skipBuildChecks },
  typescript: { ignoreBuildErrors: skipBuildChecks },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  serverExternalPackages: ["exceljs", "nodemailer", "bcryptjs"],
  images: { unoptimized: true },
  // Node 22 resolves the "module-sync" export condition (require.mjs) of these transitive
  // dependencies, which Next's file tracer doesn't follow — without this, Excel export/import
  // fails in the standalone (Docker) build with "Cannot find module …/require.mjs".
  // The place lists (cities, colleges) are read from data/places at run time, and the
  // Resume Builder's font (Inter) from data/fonts.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/generator-function/**", "./node_modules/async-function/**", "./data/fonts/*.ttf"],
    "/api/places": ["./data/places/**"],
  },
  // The website is one page: addresses of its former pages lead to the section that has their content
  // (the query is kept, so /jobs?q=… still searches) and a shared job link to the job in the student portal.
  async redirects() {
    const to = (destination: string, ...sources: string[]) => sources.map((source) => ({ source, destination, permanent: false }));
    return [
      ...to("/student/jobs/:id", "/jobs/:id"),
      ...to("/student/jobs", "/jobs"),
      ...to("/student/internships", "/internships"),
      ...to("/#who", "/for-students", "/for-colleges"),
      ...to("/#corporates", "/for-employers"),
      ...to("/#about", "/about"),
      ...to("/", "/faqs", "/help"),
      // The previous version is switched off: its pages showed live data without checking the sign-in.
      ...to("/", "/demo-old", "/demo-old/:path*"),
    ];
  },
  // /home2 is a supplied landing page draft, served as the file it came as. Kept out of search engines like the other drafts.
  async rewrites() {
    return [{ source: "/home2", destination: "/home2.html" }];
  },
  async headers() {
    return ["/home2", "/home2.html"].map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }));
  },
};

export default nextConfig;
