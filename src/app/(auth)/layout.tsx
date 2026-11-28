import Link from "next/link";
import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const actor = await getActor();
  if (actor && actor.status !== "SUSPENDED") redirect(actor.onboarded || actor.role === "SUPER_ADMIN" ? PORTAL_HOME[actor.role] : "/onboarding");
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between bg-sidebar p-10 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">J</span> JOB OS</Link>
        <div className="space-y-6">
          <h2 className="text-3xl font-semibold leading-tight">One operating system for careers, recruitment and campus placements.</h2>
          <ul className="space-y-3 text-sm text-sidebar-muted">
            <li>• Students build profiles, apply and track every application stage.</li>
            <li>• Companies run a full ATS — pipelines, interviews, offers and analytics.</li>
            <li>• Colleges manage departments, placement drives, internships and partnerships.</li>
          </ul>
        </div>
        <p className="text-xs text-sidebar-muted">© {new Date().getFullYear()} JOB OS</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
