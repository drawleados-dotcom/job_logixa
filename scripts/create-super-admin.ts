/**
 * Secure Super Admin provisioning (Super Admins cannot self-register in the UI).
 *   npm run admin:create -- --email ops@company.com --name "Ops Admin"
 * The password is read from SUPER_ADMIN_PASSWORD or prompted interactively (never passed as a CLI arg).
 */
import readline from "node:readline";
import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth/password";
import { audit } from "../src/lib/audit";
import { passwordSchema } from "../src/lib/validation/auth";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}
function prompt(q: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => rl.question(q, (a) => { rl.close(); res(a); }));
}

async function main() {
  const email = (arg("email") ?? (await prompt("Email: "))).trim().toLowerCase();
  const name = arg("name") ?? (await prompt("Full name: "));
  const password = process.env.SUPER_ADMIN_PASSWORD ?? (await prompt("Password (8+ characters with a letter, a number and a special character): "));
  passwordSchema.parse(password);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) throw new Error(`A user with ${email} already exists (role ${existing.role}).`);
  const u = await db.user.create({ data: { email, name, role: "SUPER_ADMIN", passwordHash: await hashPassword(password), emailVerifiedAt: new Date(), onboardedAt: new Date() } });
  await audit({ actorId: null, action: "admin.created_via_cli", entityType: "User", entityId: u.id, meta: { email } });
  console.log(`Super Admin created: ${email}`);
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); }).finally(() => db.$disconnect());
