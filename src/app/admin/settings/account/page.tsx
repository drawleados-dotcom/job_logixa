import { requirePortal } from "@/lib/auth/current";
import { SettingsPage } from "@/components/app/settings";

/** The admin's own account: photo, password, two-factor authentication and sessions. */
export default async function AdminAccount() {
  return <SettingsPage actor={await requirePortal("SUPER_ADMIN")} />;
}
