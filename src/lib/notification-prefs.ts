/**
 * The recruitment notifications a team member can turn off (Settings → Notifications). A kind
 * covers the notification types that start with one of its prefixes. Safe to import in client components.
 */
export const NOTIFICATION_KINDS = [
  { key: "applications", label: "New applications & withdrawals", hint: "A candidate applies to or withdraws from one of your jobs", prefixes: ["application.new", "application.withdrawn"] },
  { key: "assignments", label: "Assigned to me", hint: "A candidate or a recruitment task is assigned to you", prefixes: ["application.assigned", "task.assigned"] },
  { key: "messages", label: "Candidate messages", hint: "A candidate writes in the Inbox", prefixes: ["application.message"] },
  { key: "interviews", label: "Interviews", hint: "Panels, confirmations, reschedule requests, reminders and feedback", prefixes: ["interview."] },
  { key: "offers", label: "Offers", hint: "Candidates' questions and decisions on offers", prefixes: ["offer."] },
  { key: "escalations", label: "SLA escalations & reminders", hint: "Approvals escalated to you, overdue tasks and assessment reminders", prefixes: ["sla.", "task.reminder"] },
  { key: "campus", label: "Campus drives & events", hint: "Invitations and updates from colleges", prefixes: ["drive.", "event."] },
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]["key"];
export const NOTIFICATION_KEYS = NOTIFICATION_KINDS.map((k) => k.key) as NotificationKind[];

/** The kind a notification type belongs to; null for ones that can't be turned off. */
export function notificationKind(type: string): NotificationKind | null {
  return NOTIFICATION_KINDS.find((k) => k.prefixes.some((p) => (p.endsWith(".") ? type.startsWith(p) : type === p)))?.key ?? null;
}
