import type { NextConfig } from "next";

/**
 * The previous version of Logixa stays available at /demo-old: it runs as its own container
 * (`app-old` in docker-compose.yml, built from the `demo-old` branch with basePath "/demo-old")
 * and this app proxies every /demo-old request to it. Evaluated at build time, so the default is
 * the container's address on the compose network; set DEMO_OLD_ORIGIN when building elsewhere.
 */
const DEMO_OLD_ORIGIN = process.env.DEMO_OLD_ORIGIN ?? "http://app-old:3000";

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
      ...to("/#jobs", "/jobs"),
      ...to("/?type=INTERNSHIP#jobs", "/internships"),
      ...to("/#who", "/for-students", "/for-colleges"),
      ...to("/#corporates", "/for-employers"),
      ...to("/#about", "/about"),
      ...to("/#faq", "/faqs", "/help"),
      ...to("/#contact", "/contact"),
    ];
  },
  async rewrites() {
    return [
      { source: "/demo-old", destination: `${DEMO_OLD_ORIGIN}/demo-old` },
      { source: "/demo-old/:path*", destination: `${DEMO_OLD_ORIGIN}/demo-old/:path*` },
    ];
  },
};

export default nextConfig;
