import type { MovableId } from "@/lib/landing/schema";

/**
 * Landing sections the home page (and /dummy) leaves out, whatever Content & CMS says; the menu and the footer leave
 * out their links too (site-nav.tsx, header.tsx). A plain module, so the page (server) and the menu (client) both read the list.
 */
export const DUMMY_HIDDEN: readonly MovableId[] = ["industries", "training"];
