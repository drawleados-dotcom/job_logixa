import { notFound } from "next/navigation";
import { requirePortal } from "@/lib/auth/current";
import { getAllSettings } from "@/lib/services/settings";
import { NOTICES, type NoticeId } from "@/lib/notices";
import { PageHeader } from "@/components/app/page";
import { Card, CardContent } from "@/components/ui/card";
import { NoticeEditor } from "../editor";

/** One automatic notice on a page of its own, opened from its row in the Communications Center. */
export default async function NoticePage({ params }: { params: Promise<{ id: string }> }) {
  const [actor, settings] = await Promise.all([requirePortal("SUPER_ADMIN"), getAllSettings()]);
  const { id: asked } = await params;
  const id = (Object.keys(NOTICES) as NoticeId[]).find((n) => n === asked);
  if (!id) notFound();
  return (
    <>
      <PageHeader title={NOTICES[id].title} back={{ href: "/admin/communications", label: "Communications Center" }} description={NOTICES[id].when} />
      <Card className="max-w-2xl">
        <CardContent className="pt-6"><NoticeEditor id={id} settings={settings} readOnly={actor?.role !== "SUPER_ADMIN"} /></CardContent>
      </Card>
    </>
  );
}
