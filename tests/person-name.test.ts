import { beforeAll, describe, expect, it } from "vitest";
import { loadActor } from "@/lib/auth/actor";
import { db } from "@/lib/db";
import { personName } from "@/lib/person-name";
import { makeStudent, resetDb } from "./helpers";

describe("People's names", () => {
  beforeAll(resetDb);

  it("start each part with a capital, leaving initials and mixed case alone", () => {
    const cases = { "susmitha m": "Susmitha M", "RAHUL VERMA": "Rahul Verma", "mary-ann o'brien": "Mary-Ann O'Brien", "m.susmitha": "M.Susmitha", "KVS Prasad": "KVS Prasad", "Ronald McDonald": "Ronald McDonald", "élodie": "Élodie", "சுஸ்மிதா": "சுஸ்மிதா", "": "" };
    for (const [typed, shown] of Object.entries(cases)) expect(personName(typed), typed).toBe(shown);
  });

  it("are read that way everywhere, also through relations and in transactions; the stored name is untouched", async () => {
    const s = await makeStudent("susmitha m", "susmitha@student.test");
    expect(s.name).toBe("Susmitha M");
    expect((await loadActor(s.id))!.name).toBe("Susmitha M");
    const profile = await db.studentProfile.findUniqueOrThrow({ where: { id: s.studentId! }, include: { user: { select: { name: true } } } });
    expect(JSON.parse(JSON.stringify(profile.user))).toEqual({ name: "Susmitha M" });
    expect((await db.$transaction((tx) => tx.user.findUniqueOrThrow({ where: { id: s.id }, select: { name: true } }))).name).toBe("Susmitha M");
    expect(await db.user.count({ where: { name: "susmitha m" } })).toBe(1);
  });
});
