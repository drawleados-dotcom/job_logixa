import { getActor } from "@/lib/auth/current";
import { SettingsPage } from "@/components/app/settings";

export default async function Page() {
  return <SettingsPage actor={(await getActor())!} />;
}
