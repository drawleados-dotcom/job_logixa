import { Prisma } from "@prisma/client";

/**
 * A person's name with a capital at the start of each part: "susmitha m" → "Susmitha M", "RAHUL VERMA" → "Rahul Verma".
 * Names already in mixed case ("McDonald") and initials ("KVS", "S.K.") are left alone.
 */
export function personName(name: string) {
  return name.replace(/\p{L}[\p{L}\p{M}]*/gu, (word) => {
    const shouting = word.length >= 3 && word === word.toUpperCase() && word !== word.toLowerCase() && /[AEIOUY]/i.test(word);
    if (shouting) return word[0] + word.slice(1).toLowerCase();
    return word === word.toLowerCase() ? word[0]!.toUpperCase() + word.slice(1) : word;
  });
}

/** Every user's name is read this way, so all pages, emails, exports and documents show it the same. The stored name is untouched. */
export const personNames = Prisma.defineExtension({
  name: "person-names",
  result: { user: { name: { needs: { name: true }, compute: (u: { name: string }) => personName(u.name) } } },
});
