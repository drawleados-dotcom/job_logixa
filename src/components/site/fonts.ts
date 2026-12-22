import { Montserrat, Plus_Jakarta_Sans } from "next/font/google";

/** The display face in true italic, for the emphasised words in headings. */
export const displayItalic = Plus_Jakarta_Sans({ subsets: ["latin"], style: "italic", preload: false });

/** The /dummy hero's words, in the geometric face of its design. */
export const heroSans = Montserrat({ subsets: ["latin"], weight: ["500", "700", "800"], preload: false });
