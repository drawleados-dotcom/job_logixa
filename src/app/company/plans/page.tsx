import { requirePortal } from "@/lib/auth/current";
import { PlansPage } from "@/components/app/plans-page";

export const metadata = { title: "Plans & Billing" };

export default async function Page() {
  return <PlansPage actor={await requirePortal("COMPANY")} />;
}
