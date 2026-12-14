import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { orgHref } from "../org-types";

/** Old links: organizations now open under /admin/companies or /admin/colleges. */
export default async function OrganizationRedirect({ params }: { params: Promise<{ id: string }> }) {
  const o = await db.organization.findUnique({ where: { id: (await params).id }, select: { id: true, type: true } });
  if (!o) notFound();
  redirect(orgHref(o));
}
