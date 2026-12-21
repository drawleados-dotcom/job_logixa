/**
 * Partner colleges and companies shown in the logo strip under the home page hero.
 * Add only real partners who have agreed to appear. The strip stays hidden while this list is empty.
 * Logos go in public/images/partners/ (a wide SVG or PNG on a transparent background works best);
 * without a logo the partner's name is shown instead.
 */
export type Partner = { name: string; logo?: string };

export const PARTNERS: Partner[] = [];
