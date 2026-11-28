import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  serverExternalPackages: ["exceljs", "nodemailer", "bcryptjs"],
  images: { unoptimized: true },
};

export default nextConfig;
