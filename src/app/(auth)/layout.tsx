import Image from "next/image";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { getActor } from "@/lib/auth/current";
import { PORTAL_HOME } from "@/lib/auth/actor";
import { isAdminRole } from "@/lib/permissions";
import { BRAND } from "@/lib/brand";
import { Logo } from "@/components/brand/logo";
import { withBase } from "@/lib/base-path";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const actor = await getActor();
  if (actor && actor.status !== "SUSPENDED") redirect(actor.onboarded || isAdminRole(actor.role) ? PORTAL_HOME[actor.role] : "/onboarding");
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-navy via-brand-blue to-brand-teal p-10 text-white lg:flex">
        <Logo tone="dark" />
        <div className="space-y-6">
          <h2 className="max-w-md text-3xl font-semibold leading-tight">From campus to career — one platform for students, colleges and employers.</h2>
          <ul className="space-y-3 text-sm text-white/85">
            {[
              "Students build verified profiles, apply in one click and track every stage.",
              "Employers post jobs, run a full ATS, interview and issue offers.",
              "Colleges manage drives, placement policies and verified outcomes.",
            ].map((t) => <li key={t} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-200" />{t}</li>)}
          </ul>
        </div>
        <p className="text-xs text-white/70">© {new Date().getFullYear()} {BRAND.name}</p>
        <Image src={withBase("/brand/logixa-mark.png")} alt="" width={512} height={354} className="pointer-events-none absolute -bottom-10 -right-16 w-96 opacity-10" />
      </div>
      <div className="flex flex-col items-center justify-center p-6">
        <div className="mb-8 lg:hidden"><Logo /></div>
        <main id="main" className="w-full max-w-lg">{children}</main>
      </div>
    </div>
  );
}
