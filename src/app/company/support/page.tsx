import { requirePortal } from "@/lib/auth/current";
import { SupportPage } from "@/components/app/support";

export const metadata = { title: "Help & Support" };

export default async function Page() {
  return <SupportPage actor={await requirePortal("COMPANY")} />;
}
