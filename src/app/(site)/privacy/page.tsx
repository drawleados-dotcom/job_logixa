import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <ProsePage title="Privacy policy" updated="28 November 2026">
      <p className="rounded-xl border border-warning/40 bg-warning/10 p-3">This policy describes how the Logixa platform handles personal data. It is a working draft that must be reviewed by legal counsel before public launch.</p>
      <h2>Who we are</h2>
      <p>Logixa operates a campus recruitment, employment and career-readiness platform connecting students, educational institutions and employers. For questions about this policy, sign in and write to us from <Link href="/login">Help &amp; Support</Link>.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Account data: name, email address, mobile number, password (stored only as a secure hash) and sign-in history.</li>
        <li>Student profile data you provide: address, college, degree, branch, graduation year, roll number, academic scores, skills, experience, projects, resumes and documents.</li>
        <li>Organization data: company or institution details, verification documents and team members.</li>
        <li>Recruitment data: applications, screening answers, interview schedules and feedback, offers and joining records.</li>
        <li>Technical data: device and browser information and IP address, used for security and rate limiting.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To run the platform: matching students with opportunities, processing applications, scheduling interviews and recording offers and placements.</li>
        <li>To verify identities and organizations and to prevent fraud and abuse.</li>
        <li>To send service messages by email, SMS and in-app notification.</li>
        <li>To produce reports for students, colleges, employers and administrators within their permissions.</li>
      </ul>
      <h2>Who can see your data</h2>
      <ul>
        <li>Employers see a student&apos;s profile, resume and attached documents only after the student applies to their job.</li>
        <li>A student&apos;s college sees their applications and documents only if the student enables sharing; colleges always see placement-drive activity at their own institution.</li>
        <li>Recruiters&apos; internal notes are never shown to students.</li>
        <li>Logixa administrators access data only to operate, support and secure the platform, and administrative actions are audit-logged.</li>
      </ul>
      <h2>Your choices and rights</h2>
      <p>You can view and update your profile, control sharing with your college, download your documents and close your account. You may ask us to access, correct or delete your personal data, subject to records we must keep by law. We intend to comply with applicable Indian data-protection law, including the Digital Personal Data Protection Act, 2023.</p>
      <h2>Retention and security</h2>
      <p>Files are stored privately and shared only through short-lived signed links. Uploads are size-limited and scanned. Sessions, verification codes, read notifications and delivery records are deleted after the retention period configured by the platform. Data is encrypted in transit.</p>
      <h2>Changes</h2>
      <p>We will post changes to this policy on this page and update the date above.</p>
    </ProsePage>
  );
}
