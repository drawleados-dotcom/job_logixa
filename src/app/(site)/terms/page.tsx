import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Terms of service" };

export default function Terms() {
  return (
    <ProsePage title="Terms of service" updated="28 November 2026">
      <p className="rounded-xl border border-warning/40 bg-warning/10 p-3">These terms are a working draft that must be reviewed by legal counsel before public launch.</p>
      <h2>Using Logixa</h2>
      <p>By creating an account you agree to these terms. You must provide accurate information, keep your password and verification codes confidential, and use the platform only for genuine education, recruitment and placement purposes.</p>
      <h2>Students</h2>
      <ul>
        <li>Information in your profile, resumes and documents must be truthful. Colleges may verify your academic record.</li>
        <li>Applying for ordinary jobs is free. Purchasing optional training is never a condition of applying.</li>
        <li>Respond to interviews and offers in good faith; your college&apos;s placement policy may limit how many offers you can accept.</li>
      </ul>
      <h2>Employers</h2>
      <ul>
        <li>Your company must be verified before you publish jobs. Postings must describe real openings and comply with applicable employment and anti-discrimination law.</li>
        <li>Use candidate data only for the recruitment it was shared for. Don&apos;t charge candidates any fee.</li>
        <li>Participation in live projects or training is voluntary.</li>
      </ul>
      <h2>Colleges</h2>
      <ul>
        <li>Add only students who are enrolled at your institution and keep their academic records accurate.</li>
        <li>Placement policies you configure apply only to your own students and must be disclosed to them.</li>
      </ul>
      <h2>Prohibited use</h2>
      <p>Fraudulent or misleading job postings, harvesting user data, uploading malicious files, attempting to access other organizations&apos; data, or interfering with the platform are prohibited. Logixa may remove content and suspend accounts that break these rules.</p>
      <h2>Liability</h2>
      <p>Logixa provides the platform to connect users and does not guarantee employment, hiring outcomes or the accuracy of information provided by other users.</p>
      <h2>Changes and contact</h2>
      <p>We may update these terms and will post changes here. Questions: sign in and write to us from <Link href="/login">Help &amp; Support</Link>.</p>
    </ProsePage>
  );
}
