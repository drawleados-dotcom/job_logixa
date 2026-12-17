"use client";
import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import type { OrgType } from "@prisma/client";
import { importOrganizationsAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemedSelect } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ImportResult } from "@/lib/services/org-import";

const COLUMNS: Record<OrgType, { required: string[]; optional: string }> = {
  COMPANY: { required: ["Company Name", "Email"], optional: "Contact Name, Website, Industry, Company Size, City, State, Country, Phone, HR Contact Name, HR Designation, HR Email, HR Phone, Registration ID, Description" },
  COLLEGE: { required: ["College Name", "Email"], optional: "Contact Name, Website, City, State, Country, Phone, Accreditation, University, Established Year, Placement Officer, Placement Email, Placement Phone, Description" },
};

/** Super Admin: bulk-adds companies or colleges from a CSV / Excel file or a Google Sheet. */
export function ImportOrgsDialog({ type, template }: { type: OrgType; template: string }) {
  const plural = type === "COMPANY" ? "companies" : "colleges";
  const [open, setOpen] = React.useState(false);
  const [source, setSource] = React.useState<"file" | "sheet">("file");
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [pending, start] = React.useTransition();
  const router = useRouter();
  const cols = COLUMNS[type];

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setResult(null); }}>
      <DialogTrigger asChild><Button variant="outline"><Upload /> Import {plural}</Button></DialogTrigger>
      <DialogContent wide>
        <DialogHeader>
          <DialogTitle>Import {plural}</DialogTitle>
          <DialogDescription>
            One {type === "COMPANY" ? "company" : "college"} per row, under a header row. Needed: <b>{cols.required.join(", ")}</b>. The email becomes the owner&apos;s sign-in. Optional: {cols.optional}. Up to 1,000 rows.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          fd.set("type", type);
          fd.set("source", source);
          start(async () => {
            const r = await importOrganizationsAction(fd);
            if (!r.ok) { toast.error(r.error); return; }
            setResult(r.data);
            if (r.data.created) { toast.success(`Imported ${r.data.created} ${r.data.created === 1 ? (type === "COMPANY" ? "company" : "college") : plural}`); router.refresh(); }
            else toast.warning(`No ${plural} were added`);
          });
        }}>
          <Tabs value={source} onValueChange={(v) => setSource(v as "file" | "sheet")}>
            <TabsList variant="soft">
              <TabsTrigger value="file">CSV / Excel file</TabsTrigger>
              <TabsTrigger value="sheet">Google Sheets link</TabsTrigger>
            </TabsList>
            <TabsContent value="file" className="mt-3 space-y-2">
              <Input type="file" name="file" accept=".csv,.xlsx" required />
              <a className="inline-flex items-center gap-1 text-xs text-primary underline" href={`data:text/csv;charset=utf-8,${encodeURIComponent(template)}`} download={`${plural}-template.csv`}><Download className="h-3.5 w-3.5" /> Download template</a>
            </TabsContent>
            <TabsContent value="sheet" className="mt-3 space-y-2">
              <Input name="sheetUrl" type="url" placeholder="https://docs.google.com/spreadsheets/d/…" required />
              <p className="flex gap-1.5 text-xs text-muted-foreground"><FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                <span>In Google Sheets choose <b>Share → General access → Anyone with the link (Viewer)</b> and paste the link. The tab open in the link is read; its first row must hold the column names, as in the template.</span>
              </p>
            </TabsContent>
          </Tabs>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Status after import</Label>
              <ThemedSelect name="status" defaultValue="VERIFIED">
                <option value="VERIFIED">Verified (ready to use)</option>
                <option value="PENDING">Pending (review each one)</option>
              </ThemedSelect>
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" name="sendInvites" defaultChecked /> Email each owner an activation link</label>
          </div>
          <Button type="submit" loading={pending}>Import</Button>
        </form>
        {result && (
          <div className="rounded-2xl border p-3 text-sm">
            <p><b>{result.created}</b> added · <b>{result.skipped.length}</b> skipped · <b className={result.failed.length ? "text-destructive" : ""}>{result.failed.length}</b> failed · {result.total} rows read</p>
            {(result.skipped.length > 0 || result.failed.length > 0) && (
              <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto text-xs">
                {result.failed.map((f) => <li key={`f${f.row}`} className="text-destructive">Row {f.row}{f.name && ` (${f.name})`}: {f.error}</li>)}
                {result.skipped.map((s) => <li key={`s${s.row}`} className="text-muted-foreground">Row {s.row} ({s.name}): skipped, {s.reason.charAt(0).toLowerCase() + s.reason.slice(1)}</li>)}
              </ul>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
