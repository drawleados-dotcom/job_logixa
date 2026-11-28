import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getAllSettings, graduationYearOptions } from "@/lib/services/settings";
import { RegisterForm } from "./form";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const [colleges, settings] = await Promise.all([
    db.organization.findMany({ where: { type: "COLLEGE", status: "VERIFIED" }, select: { id: true, name: true, city: true, state: true }, orderBy: { name: "asc" } }),
    getAllSettings(),
  ]);
  return (
    <RegisterForm
      initialType={type === "COMPANY" || type === "COLLEGE" ? type : "STUDENT"}
      colleges={colleges}
      degrees={settings.masterDegrees}
      branches={settings.masterBranches}
      years={graduationYearOptions()}
      partnerOnly={settings.studentRegistrationMode === "PARTNER_COLLEGES"}
    />
  );
}
