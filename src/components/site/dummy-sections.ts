import type { MovableId } from "@/lib/landing/schema";

/**
 * Landing sections /dummy leaves out, whatever Content & CMS shows on the home page; its menu leaves out their
 * links too (site-nav.tsx). A plain module, so the page (server) and the menu (client) both read the list.
 */
export const DUMMY_HIDDEN: readonly MovableId[] = ["industries", "training"];
