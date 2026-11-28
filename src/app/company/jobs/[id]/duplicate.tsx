"use client";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { ActionButton } from "@/components/app/action-button";
import { duplicateJobAction } from "@/server/actions/company";

export function DuplicateJobButton({ id }: { id: string }) {
  const router = useRouter();
  return <ActionButton variant="outline" action={() => duplicateJobAction(id)} onDone={(d) => d?.id && router.push(`/company/jobs/${d.id}/edit`)}><Copy /> Duplicate</ActionButton>;
}
