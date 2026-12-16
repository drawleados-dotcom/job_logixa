import { PrismaClient } from "@prisma/client";
import { normalizeNulls } from "./db-normalize";
import { personNames } from "./person-name";

function createClient() {
  return new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] }).$extends(normalizeNulls).$extends(personNames);
}
type DbClient = ReturnType<typeof createClient>;

const globalForPrisma = globalThis as unknown as { prisma?: DbClient };

export const db: DbClient = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Tx = Omit<DbClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

/**
 * Deletes every document in every collection of the connected MongoDB database (indexes are kept).
 * Used by the test suite and `SEED_FORCE=1 npm run db:seed`. Never call this from application code.
 */
export async function wipeDatabase(client: Pick<DbClient, "$runCommandRaw"> = db) {
  const res = (await client.$runCommandRaw({ listCollections: 1, nameOnly: true })) as { cursor: { firstBatch: { name: string }[] } };
  for (const { name } of res.cursor.firstBatch) {
    if (name.startsWith("system.")) continue;
    await client.$runCommandRaw({ delete: name, deletes: [{ q: {}, limit: 0 }] });
  }
}
