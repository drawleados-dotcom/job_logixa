"use client";
import * as React from "react";
import Link from "next/link";
import { Check, ChevronDown, Pencil, Target } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { setTargetRoleAction } from "@/server/actions/student";

/** Picks which of the preferred roles the dashboard measures the student against. The first one is the target. */
export function TargetRole({ roles }: { roles: string[] }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const target = roles[0];
  if (!target) return <Button asChild variant="outline"><Link href="/student/profile#preferences"><Target aria-hidden="true" /> Set your target role</Link></Button>;
  const choose = (role: string) => start(async () => {
    const r = await setTargetRoleAction(role);
    if (r.ok) { toast.success(r.message); router.refresh(); } else toast.error(r.error);
  });
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" loading={pending} aria-label={`Target role: ${target}. Change`} className="min-w-0 max-w-full">
            {!pending && <Target aria-hidden="true" />}<span className="truncate">{target}</span><ChevronDown aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-w-[calc(100vw-2rem)]">
          {roles.map((role) => (
            <DropdownMenuItem key={role} onSelect={() => role !== target && choose(role)}>
              <span className="min-w-0 truncate">{role}</span>{role === target && <Check aria-label="Current target role" className="ml-auto" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link href="/student/profile#preferences"><Pencil /> Edit job roles</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <span aria-hidden="true" className="text-sm text-muted-foreground">Target role</span>
    </div>
  );
}
