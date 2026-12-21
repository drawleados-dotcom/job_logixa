import { requirePortal } from "@/lib/auth/current";
import { TeamPage } from "@/components/app/team";

export default async function Page() {
  return <TeamPage actor={await requirePortal("COMPANY")} />;
}
