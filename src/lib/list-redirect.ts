import { redirect } from "next/navigation";

type Params = Record<string, string | string[] | undefined>;

/**
 * The admin lists used to live at the section's own address. Links with filters (in emails and
 * notifications already sent, and bookmarks) still point there: they go on to the list.
 */
export async function toListIfFiltered(searchParams: Promise<Params>, list: string) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === "string" && v) q.set(k, v);
  if (q.size) redirect(`${list}?${q}`);
}
