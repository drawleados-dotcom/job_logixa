import { z } from "zod";

const optText = (max: number) => z.string().trim().max(max).optional().or(z.literal("").transform(() => undefined));

/** Admin-managed website content: FAQ, testimonial or home-page banner. */
export const contentSchema = z.object({
  kind: z.enum(["FAQ", "TESTIMONIAL", "BANNER"]),
  title: z.string().trim().min(2, "Add a title").max(200),
  body: z.string().trim().min(2, "Add the text").max(5000),
  author: optText(100),
  authorRole: optText(150),
  audience: z.enum(["GENERAL", "STUDENT", "COLLEGE", "EMPLOYER"]).optional().or(z.literal("").transform(() => undefined)),
  sortOrder: z.preprocess((v) => (v === "" || v == null ? 0 : Number(v)), z.number().int().min(0).max(1000)),
  published: z.boolean().default(true),
});
export type ContentInput = z.input<typeof contentSchema>;

/** Public Contact Us form. `website` is a honeypot that real visitors never fill in. */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: optText(25),
  organization: optText(150),
  topic: z.enum(["STUDENT", "COLLEGE", "EMPLOYER", "PARTNERSHIP", "SUPPORT", "OTHER"], { message: "Select your role" }),
  subject: optText(150),
  message: z.string().trim().min(10, "Tell us a little more (10+ characters)").max(5000),
  website: z.string().max(0).optional().or(z.literal("")),
});
export type ContactInput = z.input<typeof contactSchema>;

/** What the page asks for on top: a subject, and agreement to be contacted. */
export const contactFormSchema = contactSchema.extend({
  subject: z.string().trim().min(2, "Enter a subject").max(150),
  consent: z.boolean().refine((v) => v, "Please agree so we can reply to you"),
});
export type ContactFormInput = z.input<typeof contactFormSchema>;
