"use client";
import * as React from "react";

/** Fired by My Profile's section links (profile strength) to open that section's form. */
export const OPEN_SECTION_EVENT = "profile:open-section";

/** Runs `open` when a profile section link asks for section `id`. */
export function useOpenSection(id: string | undefined, open: () => void) {
  const ref = React.useRef(open);
  React.useEffect(() => { ref.current = open; });
  React.useEffect(() => {
    if (!id) return;
    const on = (e: Event) => { if ((e as CustomEvent<string>).detail === id) ref.current(); };
    window.addEventListener(OPEN_SECTION_EVENT, on);
    return () => window.removeEventListener(OPEN_SECTION_EVENT, on);
  }, [id]);
}
