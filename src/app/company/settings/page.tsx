import { requirePortal } from "@/lib/auth/current";
import { SettingsPage } from "@/components/app/settings";

export const metadata = { title: "Settings" };

export default async function Page() {
  return <SettingsPage actor={await requirePortal("COMPANY")} />;
}
