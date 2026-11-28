import { execSync } from "node:child_process";

export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set (see .env.example). Start a DB with `npm run db:start`.");
  if (!/test/i.test(new URL(url).pathname)) throw new Error("Refusing to run tests: TEST_DATABASE_URL must point to a database whose name contains 'test'");
  // Non-destructive: applies pending migrations. Each test file truncates its own data (tests/helpers.ts → resetDb).
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
}
