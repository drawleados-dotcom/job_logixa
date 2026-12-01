import type { NextConfig } from "next";

/**
 * This branch is the previous version of Logixa, kept at https://logixa.drawlead.com/demo-old.
 * It runs as its own container (`app-old` in docker-compose.yml on main) and the main app proxies
 * /demo-old/* to it, so every page, asset and API route of this build lives under the base path.
 */
const basePath = "/demo-old";

const nextConfig: NextConfig = {
  output: "standalone",
  basePath,
  // Read by withBase() for plain links, GET forms and images, which Next doesn't prefix itself.
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  experimental: {
    // Requests reach this app through the main app's proxy, so allow the public origin explicitly.
    serverActions: { bodySizeLimit: "12mb", allowedOrigins: ["logixa.drawlead.com", "localhost:3000"] },
  },
  serverExternalPackages: ["exceljs", "nodemailer", "bcryptjs"],
  images: { unoptimized: true },
  // Node 22 resolves the "module-sync" export condition (require.mjs) of these transitive
  // dependencies, which Next's file tracer doesn't follow — without this, Excel export/import
  // fails in the standalone (Docker) build with "Cannot find module …/require.mjs".
  outputFileTracingIncludes: { "/**": ["./node_modules/generator-function/**", "./node_modules/async-function/**"] },
};

export default nextConfig;
