import { SETTING_DEFAULTS, type getAllSettings } from "@/lib/services/settings";
import { NOTICES, type NoticeId } from "@/lib/notices";
import { NoticeForm } from "./form";

/** The form for one notice, filled with its saved wording. */
export function NoticeEditor({ id, settings: s, readOnly }: { id: NoticeId; settings: Awaited<ReturnType<typeof getAllSettings>>; readOnly?: boolean }) {
  const [title, body] = NOTICES[id].keys;
  return <NoticeForm id={id} title={s[title]} body={s[body]} defaults={{ title: SETTING_DEFAULTS[title], body: SETTING_DEFAULTS[body] }} readOnly={readOnly} />;
}
