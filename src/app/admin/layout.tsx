import { PortalLayout } from "@/components/app/portal-layout";

export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalLayout role="SUPER_ADMIN" portal="admin">{children}</PortalLayout>;
}
