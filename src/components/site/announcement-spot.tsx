"use client";
import { usePathname } from "next/navigation";

/** Pages where a running line sits under the header bar (dummy-announcement.tsx) instead of the usual one above it. */
const BELOW_HEADER = ["/dummy"];

/** Shows a running line (children) only where this page has it: above the header bar, or under it (`below`). */
export function AnnouncementSpot({ below = false, children }: { below?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  return BELOW_HEADER.includes(path) === below ? children : null;
}
