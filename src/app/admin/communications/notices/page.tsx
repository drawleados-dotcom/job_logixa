import { requirePortal } from "@/lib/auth/current";
import { getAllSettings } from "@/lib/services/settings";
import { NOTICES, type NoticeId } from "@/lib/notices";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NoticeEditor } from "./editor";

export default async function NoticesPage() {
  const [actor, settings] = await Promise.all([requirePortal("SUPER_ADMIN"), getAllSettings()]);
  return (
    <>
      <PageHeader title="Notices" back={{ href: "/admin/communications", label: "Communications Center" }} description="The wording of notices the platform sends by itself, in the app and by email. Words in {braces} are filled in when a notice is sent." />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {(Object.keys(NOTICES) as NoticeId[]).map((id) => (
          <Card key={id} id={id} className="scroll-mt-24">
            <CardHeader><CardTitle>{NOTICES[id].title}</CardTitle><CardDescription>{NOTICES[id].when}</CardDescription></CardHeader>
            <CardContent><NoticeEditor id={id} settings={settings} readOnly={actor?.role !== "SUPER_ADMIN"} /></CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
