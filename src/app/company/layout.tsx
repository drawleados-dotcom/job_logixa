import { PortalLayout } from "@/components/app/portal-layout";

export const dynamic = "force-dynamic";

/**
 * No loading.tsx here, on purpose. In the production build (Next 15.5) a Suspense boundary around the
 * page leaves links that only change the query stuck: a stage tab, a filter tile or a calendar day
 * fetches the new page but never shows it.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalLayout role="COMPANY" portal="company">{children}</PortalLayout>;
}
