"use client";
import { usePathname } from "next/navigation";

/** Pages whose header has no sign-in or dashboard button, on computers or in the phone menu; their portal cards lead in instead. */
const NO_SIGN_IN = ["/dummy"];

/** Whether this page's header shows the sign-in or dashboard button. */
export function useSignInShown() {
  return !NO_SIGN_IN.includes(usePathname());
}

/** The header's sign-in or dashboard button (children), left out on the pages above. */
export function SignInSpot({ children }: { children: React.ReactNode }) {
  return useSignInShown() ? children : null;
}
