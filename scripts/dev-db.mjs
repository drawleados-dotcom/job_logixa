// Starts a real PostgreSQL server for local development using the `embedded-postgres`
// package (no Docker / system install needed). For production use a managed Postgres
// (e.g. Supabase) or the `db` service in docker-compose.yml.
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";
import path from "node:path";

const port = Number(process.env.DEV_DB_PORT ?? 54329);
const dir = path.resolve(process.env.DEV_DB_DIR ?? ".dev-db");
const dbName = process.env.DEV_DB_NAME ?? "jobos";

const pg = new EmbeddedPostgres({ databaseDir: dir, user: "postgres", password: "postgres", port, persistent: true, onLog: () => {} });

if (!fs.existsSync(path.join(dir, "PG_VERSION"))) await pg.initialise();
await pg.start();
const client = pg.getPgClient();
await client.connect();
for (const name of [dbName, `${dbName}_test`]) {
  const exists = await client.query("select 1 from pg_database where datname = $1", [name]);
  if (!exists.rowCount) await client.query(`create database "${name}"`);
}
await client.end();
console.log(`PostgreSQL running on postgresql://postgres:postgres@localhost:${port}/${dbName} (Ctrl+C to stop)`);

const stop = async () => { await pg.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
