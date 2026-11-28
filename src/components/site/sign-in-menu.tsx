"use client";
import Link from "next/link";
import { Building2, ChevronDown, GraduationCap, School } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** "Sign in" with a choice of portal (the login page tailors itself to the choice). */
export function SignInMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-9 items-center gap-1 rounded-md border px-3 text-sm font-medium hover:bg-muted">Sign in <ChevronDown className="h-3.5 w-3.5" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link href="/login?as=student"><GraduationCap /> Student</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/login?as=company"><Building2 /> Employer</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/login?as=college"><School /> College</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
