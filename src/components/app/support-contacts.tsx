import * as React from "react";
import { LifeBuoy, Mail, Phone } from "lucide-react";
import { SUPPORT_EMAIL, SUPPORT_PHONES, phoneHref, phoneLabel } from "@/lib/support-contact";
import { cn } from "@/lib/utils";

const Icon = ({ children }: { children: React.ReactNode }) => <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/[0.07] text-primary [&_svg]:h-4 [&_svg]:w-4">{children}</span>;

/** How to reach Logixa support by phone and email (the job page's Need help? card, and Help & support). */
export function SupportContacts({ className }: { className?: string }) {
  return (
    <ul className={cn("space-y-3 text-sm", className)}>
      <li className="flex items-center gap-3"><Icon><LifeBuoy /></Icon><span className="font-medium">Talentsphere support</span></li>
      <li className="flex items-center gap-3"><Icon><Phone /></Icon>
        <span className="flex min-w-0 flex-col gap-1">{SUPPORT_PHONES.map((n) => <a key={n} href={phoneHref(n)} className="whitespace-nowrap font-medium text-brand-teal hover:underline">{phoneLabel(n)}</a>)}</span>
      </li>
      <li className="flex items-center gap-3"><Icon><Mail /></Icon><a href={`mailto:${SUPPORT_EMAIL}`} className="min-w-0 break-all font-medium text-brand-teal hover:underline">{SUPPORT_EMAIL}</a></li>
    </ul>
  );
}
