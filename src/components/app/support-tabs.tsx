"use client";
import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NewTicketForm } from "./support-forms";

/**
 * Help & support in two tabs: raise a ticket, or read your tickets. The contact card stays beside both.
 * The form stays rendered while hidden, so a half-written ticket survives a look at the other tab.
 */
export function SupportTabs({ count, contact, children }: { count: number; contact: React.ReactNode; /** The ticket list. */ children: React.ReactNode }) {
  const [tab, setTab] = React.useState("new");
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList variant="boxes" aria-label="Help and support">
        <TabsTrigger value="new">New ticket</TabsTrigger>
        <TabsTrigger value="tickets">Your tickets{count > 0 && ` (${count})`}</TabsTrigger>
      </TabsList>
      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <TabsContent value="new" forceMount className="mt-0 data-[state=inactive]:hidden">
            <Card><CardHeader><CardTitle>New ticket</CardTitle></CardHeader><CardContent><NewTicketForm onCreated={() => setTab("tickets")} /></CardContent></Card>
          </TabsContent>
          <TabsContent value="tickets" className="mt-0 space-y-4">{children}</TabsContent>
        </div>
        <div className="h-fit">{contact}</div>
      </div>
    </Tabs>
  );
}
