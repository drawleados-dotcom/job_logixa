import { execSync } from "node:child_process";

export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set (see .env.example). Start a DB with `npm run db:start`.");
  if (!/test/i.test(new URL(url).pathname)) throw new Error("Refusing to run tests: TEST_DATABASE_URL must point to a database whose name contains 'test'");
  // Non-destructive: syncs collections/indexes. Each test file wipes its own data (tests/helpers.ts → resetDb).
  const env = { ...process.env, DATABASE_URL: url };
  execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });
  execSync(`node scripts/db-indexes.mjs "${url}"`, { stdio: "inherit", env });
}
