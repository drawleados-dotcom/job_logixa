/**
 * Partner colleges and companies shown in the logo strip under the home page hero.
 * Add only real partners who have agreed to appear. The strip stays hidden while this list is empty.
 * Logos go in public/images/partners/ (a wide SVG or PNG on a transparent background works best);
 * without a logo the partner's name is shown instead.
 */
export type Partner = { name: string; logo?: string };

export const PARTNERS: Partner[] = [];

/**
 * Leading Indian IT employers, shown by name under the hero while there are no partners: the companies whose
 * roles our training prepares students for. They are not partners, so names only, never their logos, and the
 * strip says there is no affiliation.
 */
export const TOP_IT_COMPANIES = ["TCS", "Infosys", "Wipro", "HCLTech", "Tech Mahindra", "LTIMindtree", "Mphasis", "Persistent Systems", "Coforge", "Hexaware", "Zoho"];
