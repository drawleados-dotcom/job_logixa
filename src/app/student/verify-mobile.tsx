import Link from "next/link";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Reminder on the dashboard and Find Jobs until the student's mobile number is verified. */
export function VerifyMobile() {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-warning/[0.08] px-5 py-4 text-sm ring-1 ring-warning/20">
      <span className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning"><Smartphone className="h-4 w-4" /></span> Verify your mobile number so employers and your college can contact you.</span>
      <Button asChild size="sm" variant="outline"><Link href="/student/settings#mobile">Verify now</Link></Button>
    </div>
  );
}
