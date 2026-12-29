import { defineConfig } from "vitest/config";
import path from "node:path";
import fs from "node:fs";

// The server runs in UTC. So do the tests, whatever this computer is set to: a date shown or cut off in the
// server's own zone instead of India time would otherwise pass here and be wrong there.
process.env.TZ = "UTC";

// Load TEST_DATABASE_URL from .env if not set in the environment
if (!process.env.TEST_DATABASE_URL && fs.existsSync(".env")) {
  const m = fs.readFileSync(".env", "utf8").match(/^TEST_DATABASE_URL=(.*)$/m);
  if (m) process.env.TEST_DATABASE_URL = m[1]!.trim();
}

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    globalSetup: ["tests/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      APP_SECRET: "test-secret-test-secret-test-secret-123",
      APP_URL: "http://localhost:3000",
      STORAGE_DIR: ".test-storage",
      AUTH_PROVIDER: "local",
      STORAGE_PROVIDER: "local",
      SMTP_HOST: "",
      DISABLE_RATE_LIMIT: "1",
    },
  },
});
