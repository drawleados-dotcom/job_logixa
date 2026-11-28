// Starts a local single-node MongoDB *replica set* for development and tests.
// Prisma needs a replica set (not a standalone mongod) because it uses transactions.
//
//   npm run db:start          → mongodb://127.0.0.1:27018/?replicaSet=rs0  (data in .dev-db-mongo/)
//
// Uses a mongod already installed on this machine (PATH, MONGOMS_SYSTEM_BINARY, or the default
// Windows / Homebrew install locations); otherwise downloads one via mongodb-memory-server.
// It never touches a MongoDB service you already run on the default port 27017.
// For production use a managed replica set (e.g. MongoDB Atlas) or the `mongo` service in docker-compose.yml.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";

const port = Number(process.env.DEV_DB_PORT ?? 27018);
const dir = path.resolve(process.env.DEV_DB_DIR ?? ".dev-db-mongo");
const replSet = "rs0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uri = `mongodb://127.0.0.1:${port}/?directConnection=true`;

function findSystemMongod() {
  if (process.env.MONGOMS_SYSTEM_BINARY) return process.env.MONGOMS_SYSTEM_BINARY;
  const exe = process.platform === "win32" ? "mongod.exe" : "mongod";
  for (const p of (process.env.PATH ?? "").split(path.delimiter)) {
    const f = path.join(p, exe);
    if (p && fs.existsSync(f)) return f;
  }
  if (process.platform === "win32") {
    const root = "C:\\Program Files\\MongoDB\\Server";
    if (fs.existsSync(root)) {
      const versions = fs.readdirSync(root).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      for (const v of versions) {
        const f = path.join(root, v, "bin", exe);
        if (fs.existsSync(f)) return f;
      }
    }
  }
  for (const f of ["/opt/homebrew/bin/mongod", "/usr/local/bin/mongod", "/usr/bin/mongod"]) if (fs.existsSync(f)) return f;
  return undefined;
}

async function tryConnect(timeoutMS = 800) {
  try {
    return await MongoClient.connect(uri, { serverSelectionTimeoutMS: timeoutMS });
  } catch {
    return null;
  }
}

// Already running (e.g. started from another terminal)?
const existing = await tryConnect();
if (existing) {
  const hello = await existing.db("admin").command({ hello: 1 });
  await existing.close();
  if (hello.setName === replSet) {
    console.log(`MongoDB replica set already running on mongodb://127.0.0.1:${port}/?replicaSet=${replSet}`);
    process.exit(0);
  }
  console.error(`Port ${port} is used by another MongoDB (not replica set "${replSet}"). Set DEV_DB_PORT to a free port.`);
  process.exit(1);
}

let bin = findSystemMongod();
if (!bin) {
  console.log("No local mongod found – downloading one (first run only)…");
  const { MongoBinary } = await import("mongodb-memory-server-core");
  bin = await MongoBinary.getPath();
}

fs.mkdirSync(dir, { recursive: true });
const logFile = path.join(dir, "mongod.log");
const child = spawn(bin, ["--replSet", replSet, "--port", String(port), "--dbpath", dir, "--bind_ip", "127.0.0.1", "--logpath", logFile, "--logappend"], { stdio: "ignore" });
let stopping = false;
child.on("exit", (code) => {
  if (!stopping) console.error(`mongod exited unexpectedly (code ${code}). See ${logFile}`);
  process.exit(stopping ? 0 : code ?? 1);
});

let client = null;
for (let i = 0; !client; i++) {
  if (i > 120) throw new Error(`mongod did not start on port ${port}. See ${logFile}`);
  await sleep(500);
  client = await tryConnect();
}
const admin = client.db("admin");
try {
  await admin.command({ replSetGetStatus: 1 });
} catch (e) {
  if (e?.codeName !== "NotYetInitialized") throw e;
  await admin.command({ replSetInitiate: { _id: replSet, members: [{ _id: 0, host: `127.0.0.1:${port}` }] } });
}
for (let i = 0; ; i++) {
  const hello = await admin.command({ hello: 1 });
  if (hello.isWritablePrimary) break;
  if (i > 120) throw new Error("Replica set did not elect a primary");
  await sleep(250);
}
await client.close();
console.log(`MongoDB replica set running on mongodb://127.0.0.1:${port}/?replicaSet=${replSet} (data: ${path.relative(process.cwd(), dir)}, Ctrl+C to stop)`);

async function stop() {
  if (stopping) return;
  stopping = true;
  const c = await tryConnect(2000);
  if (c) await c.db("admin").command({ shutdown: 1 }).catch(() => {}); // clean shutdown; connection drops
  setTimeout(() => child.kill(), 10_000).unref();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
