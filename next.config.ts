import type { NextConfig } from "next";

/**
 * SKIP_BUILD_CHECKS=1 skips the lint and type-check `next build` normally runs. Deploy sets it to
 * release faster (deploy.yml), so run `npm run lint` and `npm run typecheck` yourself.
 */
const skipBuildChecks = process.env.SKIP_BUILD_CHECKS === "1";

/**
 * Sent with every response. The Content-Security-Policy only reports for now (in the browser's console) and blocks
 * nothing: once no page reports anything, rename the header to Content-Security-Policy to switch it on.
 * Google's addresses are for phone sign-in (Firebase and its reCAPTCHA); Supabase is the optional file storage.
 */
const securityHeaders = (frameOptions: "DENY" | "SAMEORIGIN", ancestors: string) => [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: frameOptions },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://www.google.com https://www.gstatic.com https://apis.google.com`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.google.com https://*.supabase.co",
      "frame-src 'self' blob: https://www.google.com https://*.firebaseapp.com https://*.supabase.co",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      `frame-ancestors ${ancestors}`,
    ].join("; "),
  },
];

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
    const drafts = ["/home2", "/home2.html"].map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }));
    // Resume previews show a file from /api/files in a frame, so those may be framed by our own pages only.
    return [
      { source: "/:path*", headers: securityHeaders("DENY", "'none'") },
      { source: "/api/files", headers: securityHeaders("SAMEORIGIN", "'self'") },
      ...drafts,
    ];
  },
};

export default nextConfig;
