import { fillNotice, NOTICES, type NoticeId } from "../notices";
import { getSetting } from "./settings";

/** Title and body of an automatic notice, in the admin's wording. */
export async function noticeText(id: NoticeId, values: Record<string, string>) {
  const [titleKey, bodyKey] = NOTICES[id].keys;
  const [title, body] = await Promise.all([getSetting(titleKey), getSetting(bodyKey)]);
  return { title: fillNotice(title, values), body: fillNotice(body, values) };
}
