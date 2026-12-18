import { z } from "zod";

export const TASK_PRIORITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"] as const;
export const TASK_STATUSES = ["OPEN", "IN_PROGRESS", "COMPLETED"] as const;

/** Action Center → Assign new task. The deadline is read in the browser's time zone. */
export const taskSchema = z.object({
  title: z.string().trim().min(3, "Give the task a title of at least 3 characters").max(140),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  priority: z.enum(TASK_PRIORITIES),
  dueAt: z.coerce.date({ errorMap: () => ({ message: "Choose a deadline" }) }),
  assigneeId: z.string().min(1, "Choose who does it"),
  applicationId: z.string().optional().or(z.literal("")),
});
export type TaskInput = z.input<typeof taskSchema>;
