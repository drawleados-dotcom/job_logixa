import { requirePortal } from "@/lib/auth/current";
import { PlansPage } from "@/components/app/plans-page";

export default async function Page() {
  return <PlansPage actor={await requirePortal("COMPANY")} />;
}
