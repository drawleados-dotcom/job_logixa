// Creates the MongoDB indexes that the Prisma schema cannot express (partial unique indexes).
// Run after `prisma db push` — `npm run db:push` does both, and the Docker image runs it on start.
// Safe to run repeatedly. Usage: node scripts/db-indexes.mjs [mongodb-url]   (default: $DATABASE_URL)
//
// Prisma turns `@unique` on an *optional* field into a plain unique index, and MongoDB indexes a
// missing value as null, so only one document could ever omit the field. These indexes are unique
// only for documents where the field holds a (non-empty) string.
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

function loadDotEnv() {
  if (process.env.DATABASE_URL || !fs.existsSync(".env")) return;
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const isSetString = (field) => ({ [field]: { $gt: "" } }); // type bracketing: matches strings only

const PARTIAL_INDEXES = [
  { collection: "User", name: "partial_User_externalAuthId_unique", key: { externalAuthId: 1 }, filter: isSetString("externalAuthId") },
  { collection: "StudentProfile", name: "partial_StudentProfile_portfolioSlug_unique", key: { portfolioSlug: 1 }, filter: isSetString("portfolioSlug") },
  { collection: "InternshipPlacement", name: "partial_InternshipPlacement_applicationId_unique", key: { applicationId: 1 }, filter: isSetString("applicationId") },
  // Only one default resume per student
  { collection: "Resume", name: "partial_Resume_oneDefault_unique", key: { studentId: 1 }, filter: { isDefault: true } },
];

async function listIndexes(db, collection) {
  try {
    const r = await db.$runCommandRaw({ listIndexes: collection });
    return r.cursor.firstBatch;
  } catch (e) {
    if (/NamespaceNotFound|ns does not exist/i.test(String(e?.message))) return []; // collection doesn't exist yet
    throw e;
  }
}

loadDotEnv();
const url = process.argv[2] ?? process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const db = new PrismaClient({ datasourceUrl: url });
try {
  for (const ix of PARTIAL_INDEXES) {
    const existing = await listIndexes(db, ix.collection);
    // Keys come back as extended JSON ({ "$numberInt": "1" }), so compare the indexed field names
    const sameKey = existing.filter((e) => Object.keys(e.key).join() === Object.keys(ix.key).join());
    const isCurrent = (e) => e.name === ix.name && JSON.stringify(e.partialFilterExpression) === JSON.stringify(ix.filter);
    // Drop plain unique indexes left by an older schema, or partial ones under another name / filter
    for (const e of sameKey) if (!isCurrent(e) && (e.unique || e.partialFilterExpression)) await db.$runCommandRaw({ dropIndexes: ix.collection, index: e.name });
    if (!sameKey.some(isCurrent)) {
      await db.$runCommandRaw({ createIndexes: ix.collection, indexes: [{ key: ix.key, name: ix.name, unique: true, partialFilterExpression: ix.filter }] });
      console.log(`[+] Partial unique index ${ix.collection}.${ix.name}`);
    }
  }
  console.log("Partial indexes are in sync.");
} finally {
  await db.$disconnect();
}
