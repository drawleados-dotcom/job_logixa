import { requirePortal } from "@/lib/auth/current";
import { SupportPage } from "@/components/app/support";

export default async function Page() {
  return <SupportPage title="Help & support" actor={await requirePortal("STUDENT")} />;
}
