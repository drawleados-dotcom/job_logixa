"use client";
import { deleteStudentAction } from "@/server/actions/admin";
import { AdminDeleteButton } from "./admin-delete";

/** Admin "Delete" for a student account: says what goes with it and asks for the admin's password. */
export function DeleteStudentButton({ userId, name, email, applications, placed }: {
  userId: string; name: string; email: string; applications?: number; placed?: boolean;
}) {
  return (
    <AdminDeleteButton title={`Delete ${name}'s account?`} done={`${name}'s account was deleted`} action={(password) => deleteStudentAction(userId, password)}
      description={<>This permanently deletes the student <b className="break-all font-medium text-foreground">{email}</b> and can&apos;t be undone.</>}>
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        <li>Profile, resumes, documents and portfolio</li>
        <li>
          {applications === undefined ? "All applications" : applications === 1 ? "1 application" : `${applications} applications`}
          {" "}with their interviews and offers. Employers stop seeing them in their pipelines.
        </li>
        <li>Campus drive, event and internship records{placed ? ", so the college's placement reports no longer count this placement" : ""}</li>
        <li>Notifications, messages and sign-in access</li>
      </ul>
      <p className="text-muted-foreground">The audit log keeps a record that you deleted this account.</p>
    </AdminDeleteButton>
  );
}
