/** How students reach Logixa's own support team (the job page's Need help? card). */
export const SUPPORT_PHONES = ["7382000500", "8332000600"];
export const SUPPORT_EMAIL = "contact@logixa.com";

/** "7382000500" → "+91 73820 00500", and the tel: link for it. */
export const phoneLabel = (n: string) => `+91 ${n.slice(0, 5)} ${n.slice(5)}`;
export const phoneHref = (n: string) => `tel:+91${n}`;
