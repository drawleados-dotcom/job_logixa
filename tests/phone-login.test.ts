import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { requestPhoneLoginCode, verifyPhoneLoginCode } from "@/lib/auth/phone-login";
import { verifyPhoneOtp } from "@/lib/auth/phone";
import { makeAdmin, makeStudent, resetDb } from "./helpers";

let student: Actor;
let phone: string;

beforeAll(async () => {
  await resetDb();
  await makeAdmin();
  student = await makeStudent("Meera Nair", "meera@phone.test"); // registers with a mobile number and verifies it
  phone = (await db.user.findUniqueOrThrow({ where: { id: student.id } })).phone!;
});

describe("Login with phone", () => {
  it("texts a code to the verified number and signs in with it", async () => {
    const sent = await requestPhoneLoginCode(phone.replace("+91", ""), "STUDENT"); // without +91, as typed
    expect(sent.phone).toBe(phone);
    expect(sent.devCode).toMatch(/^\d{6}$/);
    const r = await verifyPhoneLoginCode(phone, sent.devCode!, "STUDENT");
    expect(r.user.id).toBe(student.id);
    expect(r.token).toBeTruthy();
    // The code works once
    await expect(verifyPhoneLoginCode(phone, sent.devCode!, "STUDENT")).rejects.toThrow(/incorrect or has expired/);
  });

  it("says the same whether or not an account uses the number, and takes only the page's kind of account", async () => {
    const unknown = await requestPhoneLoginCode("91234 56780", "STUDENT");
    expect(unknown).toEqual({ phone: "+919123456780", devCode: null });
    // A student's number on the Corporate sign-in: no code, and no sign-in
    expect((await requestPhoneLoginCode(phone, "COMPANY")).devCode).toBeNull();
    await expect(verifyPhoneLoginCode(phone, "123456", "COMPANY")).rejects.toThrow(/incorrect or has expired/);
  });

  it("counts wrong codes, and a phone-verification code can't sign in", async () => {
    const sent = await requestPhoneLoginCode(phone, "STUDENT");
    const wrong = sent.devCode === "000000" ? "111111" : "000000";
    await expect(verifyPhoneLoginCode(phone, wrong, "STUDENT")).rejects.toThrow(/Incorrect code. 4 attempt/);
    // The code is checked against the sign-in formula only: phone verification refuses it
    await expect(verifyPhoneOtp(student.id, sent.devCode!)).rejects.toThrow(/Incorrect code/);
  });

  it("refuses an unverified number", async () => {
    await db.user.update({ where: { id: student.id }, data: { phoneVerifiedAt: null } });
    expect((await requestPhoneLoginCode(phone, "STUDENT")).devCode).toBeNull();
  });
});
