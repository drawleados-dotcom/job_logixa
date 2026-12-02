import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { loginWithPassword, registerAccount, userIdFromSession } from "@/lib/auth/service";
import { emailFromProof, requestSignupEmailCode, verifySignupEmailCode } from "@/lib/auth/email-code";
import { PASSWORD, resetDb, studentRegistration } from "./helpers";

beforeAll(resetDb);

const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

describe("Sign-up email confirmation with a 6-digit code", () => {
  it("emails a code, checks it once, and returns a proof for that address", async () => {
    const { email, code } = await requestSignupEmailCode("  Meena@Example.com ");
    expect(email).toBe("meena@example.com");
    expect(code).toMatch(/^\d{6}$/);
    const mail = await db.emailOutbox.findFirstOrThrow({ where: { to: "meena@example.com" }, orderBy: { createdAt: "desc" } });
    expect(mail.subject).toBe(`${code} is your Logixa verification code`);
    expect(mail.html).toContain(code);

    await expect(verifySignupEmailCode(email, wrong(code))).rejects.toThrow(/Incorrect code\. 4 attempts left/);
    const { proof } = await verifySignupEmailCode("MEENA@example.com", ` ${code.slice(0, 3)} ${code.slice(3)} `);
    expect(emailFromProof(proof)).toBe("meena@example.com");
    await expect(verifySignupEmailCode(email, code)).rejects.toThrow(/expired/); // single use
  });

  it("stops after five wrong codes, and a new code replaces the old one", async () => {
    const first = await requestSignupEmailCode("ravi@example.com");
    for (let i = 4; i >= 1; i--) await expect(verifySignupEmailCode("ravi@example.com", wrong(first.code))).rejects.toThrow(`${i} attempt`);
    await expect(verifySignupEmailCode("ravi@example.com", wrong(first.code))).rejects.toThrow(/Too many incorrect attempts/);
    await expect(verifySignupEmailCode("ravi@example.com", first.code)).rejects.toThrow(/Too many incorrect attempts/);

    const second = await requestSignupEmailCode("ravi@example.com");
    if (second.code !== first.code) await expect(verifySignupEmailCode("ravi@example.com", first.code)).rejects.toThrow(/Incorrect code/);
    await expect(verifySignupEmailCode("ravi@example.com", second.code)).resolves.toMatchObject({ email: "ravi@example.com" });
    expect(await db.signupEmailCode.count({ where: { email: "ravi@example.com" } })).toBe(1);
  });

  it("refuses expired codes and codes for an address with no code", async () => {
    const { code } = await requestSignupEmailCode("late@example.com");
    await db.signupEmailCode.updateMany({ where: { email: "late@example.com" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(verifySignupEmailCode("late@example.com", code)).rejects.toThrow(/expired/);
    await expect(verifySignupEmailCode("nobody@example.com", "123456")).rejects.toThrow(/expired/);
  });

  it("only trusts proofs it signed, for the address they name, until they expire", async () => {
    const { code } = await requestSignupEmailCode("proof@example.com");
    const { proof } = await verifySignupEmailCode("proof@example.com", code);
    const [body, sig] = proof.split(".");
    const forged = Buffer.from(JSON.stringify({ email: "victim@example.com", exp: Date.now() + 3600_000 })).toString("base64url");
    expect(emailFromProof(`${forged}.${sig}`)).toBeNull();
    expect(emailFromProof(`${body}.${sig}x`)).toBeNull();
    expect(emailFromProof("")).toBeNull();
    expect(emailFromProof(proof, Date.now() + 7 * 3600_000)).toBeNull(); // 6 hours
  });

  it("registers with the email already confirmed, so the student can sign in straight away", async () => {
    const input = studentRegistration("Shanu K", "shanu@gmail.com");
    // The sign-up form requires the code: without a proof, or with one for another address, nothing is created.
    await expect(registerAccount(input, { requireConfirmedEmail: true })).rejects.toMatchObject({ issues: [expect.objectContaining({ path: ["emailProof"] })] });
    const other = await verifySignupEmailCode("proof2@example.com", (await requestSignupEmailCode("proof2@example.com")).code);
    await expect(registerAccount({ ...input, emailProof: other.proof }, { requireConfirmedEmail: true })).rejects.toThrow(/6-digit code/);
    expect(await db.user.count({ where: { email: "shanu@gmail.com" } })).toBe(0);

    const { code } = await requestSignupEmailCode("shanu@gmail.com");
    const { proof } = await verifySignupEmailCode("shanu@gmail.com", code);
    const { user, verification } = await registerAccount({ ...input, email: "Shanu@gmail.com", emailProof: proof }, { requireConfirmedEmail: true });
    expect(user.emailVerifiedAt).not.toBeNull();
    expect(verification).toBeNull(); // no verification link
    expect(await db.emailOutbox.count({ where: { to: "shanu@gmail.com", subject: { contains: "Verify" } } })).toBe(0);
    const { token } = await loginWithPassword("shanu@gmail.com", PASSWORD);
    expect(await userIdFromSession(token)).toBe(user.id);

    await expect(requestSignupEmailCode("shanu@gmail.com")).rejects.toThrow(/already exists/);
  });

  it("doesn't ask for a code when Google already confirmed the address", async () => {
    const input = studentRegistration("Asha G", "asha.g@gmail.com", { password: undefined, withProvider: true });
    const { user } = await registerAccount(input, { requireConfirmedEmail: true, identity: { provider: "google", subject: "g-asha-g", email: "asha.g@gmail.com", emailVerified: true } });
    expect(user.emailVerifiedAt).not.toBeNull();
  });
});
