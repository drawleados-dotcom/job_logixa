import type { Metadata } from "next";
import { ContactPage } from "@/components/site/contact-page";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Questions about careers, campus partnerships or hiring? Reach the TalentSphere team, or read the answers to frequent questions.",
};

/** Contact Us, in the header and footer: a message to the team (handled in admin under Contact messages) and the FAQ. */
export default async function Contact({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { topic } = await searchParams;
  // Asks for Arial and 50px side space (globals.css), as on /dummy
  return <><span data-type="arial" data-gutter="50" hidden /><ContactPage topic={typeof topic === "string" ? topic : undefined} /></>;
}
