import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  serverExternalPackages: ["exceljs", "nodemailer", "bcryptjs"],
  images: { unoptimized: true },
  // Node 22 resolves the "module-sync" export condition (require.mjs) of these transitive
  // dependencies, which Next's file tracer doesn't follow — without this, Excel export/import
  // fails in the standalone (Docker) build with "Cannot find module …/require.mjs".
  outputFileTracingIncludes: { "/**": ["./node_modules/generator-function/**", "./node_modules/async-function/**"] },
};

export default nextConfig;
