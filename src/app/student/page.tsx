import { redirect } from "next/navigation";

// Students have no dashboard: the portal opens on Find Jobs. Sign-in, onboarding and old links
// still go to /student (PORTAL_HOME), so this page forwards them. Profile completion is in the
// account menu, placement announcements are on Placement Drives, and the "verify your mobile"
// reminder is on Find Jobs.
export default function StudentHome() {
  redirect("/student/jobs");
}
