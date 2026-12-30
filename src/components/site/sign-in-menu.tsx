"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, ChevronDown, GraduationCap, School } from "lucide-react";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** "Sign in" with a choice of portal (the login page tailors itself to the choice). */
export function SignInMenu({ className }: { className?: string }) {
  // Outlined on /contact, as in its design
  const outlined = usePathname() === "/contact";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn("group inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-full bg-primary pl-5 pr-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", className, outlined && "h-11 rounded-2xl border-2 border-brand-teal bg-white px-5 text-[#0f1a3a] hover:bg-[#eef8f6]")}>
        {outlined ? "Sign In" : <>Sign in <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal"><ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" /></span></>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link href="/login?as=student"><GraduationCap /> Student</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/login?as=company"><Building2 /> Corporate</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/login?as=college"><School /> College</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
