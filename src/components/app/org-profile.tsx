import { db } from "@/lib/db";
import type { Actor } from "@/lib/auth/actor";
import { assetUrl, privateUrl } from "@/lib/storage";
import { PageHeader, StatusBadge } from "./page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar } from "@/components/ui/misc";
import { ActionButton, UploadForm } from "./action-button";
import { deleteOrgDocumentAction, uploadOrgDocumentAction, uploadOrgLogoAction } from "@/server/actions/org";
import { CompanyProfileForm } from "@/components/forms/company-profile-form";
import { CollegeProfileForm } from "@/components/forms/college-profile-form";
import { formatDate } from "@/lib/utils";

export async function OrgProfilePage({ actor }: { actor: Actor }) {
  const org = await db.organization.findUniqueOrThrow({ where: { id: actor.org!.id }, select: { type: true, status: true, statusReason: true } });
  return (
    <>
      <PageHeader title={org.type === "COMPANY" ? "Company profile" : "Institution profile"} description={<span className="flex items-center gap-2">Verification: <StatusBadge status={org.status} />{org.statusReason && <span className="text-xs">({org.statusReason})</span>}</span>} />
      <OrgProfileContent actor={actor} />
    </>
  );
}

/** The profile form, logo and verification documents (the profile page, and Settings → Company Details). */
export async function OrgProfileContent({ actor }: { actor: Actor }) {
  const org = await db.organization.findUniqueOrThrow({ where: { id: actor.org!.id }, include: { documents: { orderBy: { createdAt: "desc" } } } });
  const [logo, docs] = await Promise.all([assetUrl(org.logoKey), Promise.all(org.documents.map(async (d) => ({ ...d, url: await privateUrl(d.fileKey, d.name) })))]);
  const isAdmin = ["OWNER", "ADMIN"].includes(actor.memberRole!);
  return (
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardContent className="pt-5">{isAdmin ? (org.type === "COMPANY" ? <CompanyProfileForm key={org.description} org={org} /> : <CollegeProfileForm org={org} />) : <p className="text-sm text-muted-foreground">Only owners and admins can edit the profile.</p>}</CardContent></Card>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Logo</CardTitle></CardHeader><CardContent className="space-y-3">
            <Avatar name={org.name} src={logo} className="h-20 w-20 rounded-xl text-xl" />
            {isAdmin && <UploadForm action={uploadOrgLogoAction} success="Logo updated" className="flex gap-2"><Input type="file" name="file" accept=".png,.jpg,.jpeg,.webp" required /><Button type="submit" variant="outline">Upload</Button></UploadForm>}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Verification documents</CardTitle><CardDescription>{org.type === "COMPANY" ? "Registration certificate, GST, etc." : "Accreditation / AICTE / UGC documents"}. Visible only to your team and Talentsphere admins.</CardDescription></CardHeader><CardContent className="space-y-3">
            {isAdmin && <UploadForm action={uploadOrgDocumentAction} success="Document uploaded" className="flex gap-2"><Input type="file" name="file" accept=".pdf,.docx,.png,.jpg,.jpeg" required /><Button type="submit" variant="outline">Upload</Button></UploadForm>}
            <ul className="divide-y text-sm">{docs.map((d) => <li key={d.id} className="flex items-center justify-between py-2"><a href={d.url} className="truncate text-primary hover:underline">{d.name}</a><span className="flex items-center gap-2 text-xs text-muted-foreground">{formatDate(d.createdAt)}{isAdmin && <ActionButton size="sm" variant="ghost" confirm="Delete document?" action={deleteOrgDocumentAction.bind(null, d.id)}>Delete</ActionButton>}</span></li>)}</ul>
            {docs.length === 0 && <p className="text-sm text-muted-foreground">No documents uploaded.</p>}
          </CardContent></Card>
        </div>
      </div>
  );
}
