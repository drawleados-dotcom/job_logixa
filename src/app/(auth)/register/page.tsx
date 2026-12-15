import type { Metadata } from "next";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { degreeBranches, getAllSettings, graduationYearOptions } from "@/lib/services/settings";
import { SIGNUP_COOKIE, enabledProviders, unseal, type PendingSignup } from "@/lib/auth/oauth";
import { listCountries } from "@/lib/places";
import { providerErrorMessage } from "@/components/auth/provider-buttons";
import { RegisterForm } from "./form";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

const TYPE = { STUDENT: "STUDENT", COMPANY: "COMPANY", COLLEGE: "COLLEGE" } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; oauth_error?: string; provider?: string }> }) {
  const { type: rawType, oauth_error, provider } = await searchParams;
  // ?type=STUDENT (from a student page, or the student sign-in) opens the student sign-up only; without it, the visitor chooses.
  const type = TYPE[rawType?.toUpperCase() as keyof typeof TYPE];
  const [colleges, settings] = await Promise.all([
    db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true, city: true, state: true, country: true, universityAffiliation: true }, orderBy: { name: "asc" } }),
    getAllSettings(),
  ]);
  // A social account with no Logixa account yet: finish signing up with it.
  const pending = unseal<PendingSignup>((await cookies()).get(SIGNUP_COOKIE)?.value);
  return (
    <RegisterForm
      initialType={type ?? "STUDENT"}
      locked={!!type}
      colleges={colleges}
      countries={listCountries().map((c) => c.name)}
      degrees={settings.masterDegrees}
      branches={degreeBranches(settings)}
      years={graduationYearOptions()}
      partnerOnly={settings.studentRegistrationMode === "PARTNER_COLLEGES"}
      googleFirst={enabledProviders().includes("google")}
      providerAccount={pending ? { provider: pending.provider, email: pending.email, emailVerified: pending.emailVerified, name: pending.name } : null}
      emailCode={env.authProvider === "local"}
      error={providerErrorMessage(oauth_error, provider) ?? undefined}
    />
  );
}
