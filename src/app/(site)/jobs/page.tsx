import type { Metadata } from "next";
import { JobBoard } from "@/components/site/job-board";

export const metadata: Metadata = { title: "Jobs", description: "Jobs from verified employers on Logixa." };

export default async function PublicJobs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <JobBoard sp={await searchParams} basePath="/jobs" title="Find jobs" />;
}
