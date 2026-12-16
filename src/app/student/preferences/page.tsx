import { redirect } from "next/navigation";

/** Job Preferences moved into My Profile; saved and emailed links still land on them. */
export default function JobPreferencesPage() {
  redirect("/student/profile#preferences");
}
