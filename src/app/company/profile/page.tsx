import { requirePortal } from "@/lib/auth/current";
import { OrgProfilePage } from "@/components/app/org-profile";

export default async function Page() {
  return <OrgProfilePage actor={await requirePortal("COMPANY")} />;
}
