import { requirePortal } from "@/lib/auth/current";
import { OrgProfilePage } from "@/components/app/org-profile";

export const metadata = { title: "Company Profile" };

export default async function Page() {
  return <OrgProfilePage actor={await requirePortal("COMPANY")} />;
}
