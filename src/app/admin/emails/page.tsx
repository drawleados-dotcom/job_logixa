import { EmailStatus, type Prisma } from "@prisma/client";
import { requirePortal } from "@/lib/auth/current";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { PageHeader, StatusBadge, FilterBar, FilterInput, FilterSelect, Pagination, pageParam } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/utils";
import { listParams } from "@/lib/list-params";

const PAGE = 50;
export default async function Emails({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requirePortal("SUPER_ADMIN");
  const sp = await listParams(searchParams, { status: EmailStatus });
  const page = pageParam(sp.page);
  const where: Prisma.EmailOutboxWhereInput = { ...(sp.to ? { to: { contains: sp.to, mode: "insensitive" } } : {}), ...(sp.status ? { status: sp.status as EmailStatus } : {}), ...(sp.channel ? { channel: sp.channel } : {}) };
  const [rows, total] = await Promise.all([db.emailOutbox.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }), db.emailOutbox.count({ where })]);
  return (
    <>
      <PageHeader title="Email & SMS delivery log" back={{ href: "/admin/communications", label: "Communications Center" }} description={env.smtpHost ? `Delivering via SMTP (${env.smtpHost}).` : "SMTP is NOT configured — emails are logged here (status LOGGED) instead of being delivered. Set SMTP_* env vars to send real email."} />
      <FilterBar action="/admin/emails"><FilterInput label="Recipient" name="to" defaultValue={sp.to} /><FilterSelect label="Status" name="status" defaultValue={sp.status} options={["QUEUED", "SENT", "LOGGED", "FAILED"].map((v) => ({ value: v, label: v.toLowerCase() }))} /><FilterSelect label="Channel" name="channel" defaultValue={sp.channel} options={[{ value: "EMAIL", label: "Email" }, { value: "SMS", label: "SMS" }]} /></FilterBar>
      <Card><Table><THead><TR><TH>When</TH><TH>Channel</TH><TH>To</TH><TH>Subject / message</TH><TH>Status</TH><TH>Error</TH></TR></THead>
        <TBody>{rows.map((r) => <TR key={r.id}><TD className="whitespace-nowrap text-xs">{formatDateTime(r.createdAt)}</TD><TD className="text-xs">{r.channel}</TD><TD className="text-xs">{r.to}</TD><TD>{r.channel === "SMS" ? <span className="text-xs">{r.html}</span> : r.subject}</TD><TD><StatusBadge status={r.status} /></TD><TD className="text-xs text-destructive">{r.error}</TD></TR>)}</TBody>
      </Table><Pagination page={page} pageSize={PAGE} total={total} searchParams={sp} basePath="/admin/emails" /></Card>
    </>
  );
}
