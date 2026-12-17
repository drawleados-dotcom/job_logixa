import type { Metadata } from "next";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { degreeBranches, getAllSettings, graduationYearOptions } from "@/lib/services/settings";
import { SIGNUP_COOKIE, enabledProviders, unseal, type PendingSignup } from "@/lib/auth/oauth";
import { accountType } from "@/lib/auth/portal-paths";
import { listCountries } from "@/lib/places";
import { providerErrorMessage } from "@/components/auth/provider-buttons";
import { RegisterForm } from "./form";
import { redirectIfSignedInAs } from "@/lib/auth/signed-in";
import { SignedInNotice } from "@/components/auth/signed-in-notice";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; oauth_error?: string; provider?: string }> }) {
  const { type: rawType, oauth_error, provider } = await searchParams;
  // One kind of account per page: ?type=COMPANY is the employer sign-up and ?type=COLLEGE the college one; otherwise it is for students.
  const type = accountType(rawType) ?? "STUDENT";
  const signedIn = await redirectIfSignedInAs(accountType(rawType) ?? "ANY");
  const [colleges, settings] = await Promise.all([
    db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true, city: true, state: true, country: true, universityAffiliation: true }, orderBy: { name: "asc" } }),
    getAllSettings(),
  ]);
  // A social account with no Logixa account yet: finish signing up with it.
  const pending = unseal<PendingSignup>((await cookies()).get(SIGNUP_COOKIE)?.value);
  return (
    <>
    {signedIn && <div className="mb-6"><SignedInNotice actor={signedIn} action="sign up" /></div>}
    <RegisterForm
      key={type}
      type={type}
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
    </>
  );
}
