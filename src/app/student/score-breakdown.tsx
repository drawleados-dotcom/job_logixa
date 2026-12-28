"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/misc";

/** What the Career Health score is made of. */
export function ScoreBreakdown({ score, parts, className }: { score: number; parts: { label: string; percent: number | null; href: string }[]; className?: string }) {
  return (
    <Dialog>
      <DialogTrigger className={className}>View score breakdown <ArrowRight aria-hidden="true" className="h-4 w-4" /></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Career Health: {score} / 100</DialogTitle>
          <DialogDescription>The average of the parts below. Improve any of them to raise your score.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-5">
          {parts.map((p) => p.percent !== null && (
            <li key={p.label}>
              <div className="mb-2 flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{p.label}</span><span className="tabular-nums">{p.percent} / 100</span></div>
              <Progress value={p.percent} tone="teal" />
              <Link href={p.href} className="mt-1.5 inline-block text-sm font-medium text-primary hover:underline">Improve</Link>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
