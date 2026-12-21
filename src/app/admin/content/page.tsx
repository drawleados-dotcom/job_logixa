import { Eye, FileEdit, Flag, Image as ImageIcon } from "lucide-react";
import { requirePortal } from "@/lib/auth/current";
import { contentOverview } from "@/lib/services/admin-overview";
import { getLanding } from "@/lib/services/landing";
import { visibleSections } from "@/lib/landing/schema";
import { AdminSection } from "@/components/app/admin-section";
import { plural } from "@/lib/utils";

const LIST = "/admin/content/library", LANDING = "/admin/content/landing";
export default async function ContentAndCms() {
  const [c, landing] = await Promise.all([contentOverview(await requirePortal("SUPER_ADMIN")), getLanding()]);
  const shown = visibleSections(landing).length, hidden = landing.order.length - shown;
  const drafts = c.hidden + (c.draft ? 1 : 0);
  const faqs = (audience: string) => (c.faqs(audience) ? plural(c.faqs(audience), "question and answer", "questions and answers") : "No questions and answers yet");
  return (
    <AdminSection
      title="Content & CMS" description="Edit the landing page, its banner and the help content."
      stats={[
        { label: "Landing Sections", value: shown, icon: Eye, href: LANDING, hint: hidden ? `${hidden} hidden` : "All of them are shown" },
        { label: "Drafts", value: drafts, icon: FileEdit, href: c.draft ? LANDING : LIST, hint: c.draft ? "Includes landing page changes" : "Saved, not on the website" },
        { label: "Reported Content", value: c.flagged, icon: Flag, tone: c.flagged ? "warning" : "default", href: "/admin/jobs/all?moderation=FLAGGED", hint: "Flagged job postings" },
        { label: "Banners", value: c.banners, icon: ImageIcon, href: `${LIST}#banner`, hint: "Published" },
      ]}
      rows={[
        { title: "Landing Page", note: c.draft ? "Unpublished changes in the draft" : "Text, images, order and visibility of every section", href: LANDING, action: "Edit" },
        { title: "Homepage Campaigns", note: "The banner above the landing page", href: `${LIST}#banner`, action: "Manage" },
        { title: "Student Career Resources", note: faqs("STUDENT"), href: `${LIST}?audience=STUDENT#faqs`, action: "Edit" },
        { title: "Employer Resource Center", note: faqs("EMPLOYER"), href: `${LIST}?audience=EMPLOYER#faqs`, action: "Edit" },
        { title: "College Help Center", note: faqs("COLLEGE"), href: `${LIST}?audience=COLLEGE#faqs`, action: "Edit" },
      ]}
      insights={[
        { title: "Publishing Workflow", note: "Draft → preview → publish", href: LANDING },
        { title: "Version History", note: c.versions ? `${plural(c.versions, "version")} you can go back to` : "Kept from the first time you publish", href: `${LANDING}#history` },
        { title: "Localization", note: "The website is in English" },
      ]}
    />
  );
}
