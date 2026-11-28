import type { Metadata } from "next";
import { JobBoard } from "@/components/site/job-board";

export const metadata: Metadata = { title: "Internships", description: "Internships from verified employers on Logixa." };

export default async function PublicInternships({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <JobBoard sp={await searchParams} basePath="/internships" title="Find internships" internshipsOnly />;
}
