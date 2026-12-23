import { PortalLayout } from "@/components/app/portal-layout";
import "./student.css";

export const dynamic = "force-dynamic";

export default function Layout({ children }: { children: React.ReactNode }) {
  // data-portal: the student portal's text sizes and colours (student.css).
  return <div data-portal="student" className="contents"><PortalLayout role="STUDENT" portal="student">{children}</PortalLayout></div>;
}
