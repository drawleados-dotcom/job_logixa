import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/site/marketing";

export const metadata: Metadata = { title: "Refund policy" };

export default function RefundPolicy() {
  return (
    <ProsePage title="Refund policy" updated="17 December 2026">
      <p className="rounded-xl border border-warning/40 bg-warning/10 p-3">This policy is a working draft that must be reviewed by legal counsel and confirmed by the business before public launch.</p>
      <h2>Free for students to apply</h2>
      <p>Creating a student account, building a profile and applying for jobs and internships on Talentsphere is free. Employers may not charge candidates any fee, and buying training is never a condition of applying for a job.</p>
      <h2>Paid training programs</h2>
      <ul>
        <li>Some optional training and skill development programs may be paid. The price, schedule and what is included are shown before you pay.</li>
        <li>You can ask for a refund if you cancel before the program starts. Once a program has started, refunds are considered case by case, for example if a session is cancelled by us or the program is not delivered as described.</li>
        <li>If we cancel or reschedule a program and the new date doesn&apos;t suit you, we refund the full amount.</li>
      </ul>
      <h2>Subscriptions for colleges and employers</h2>
      <ul>
        <li>Paid plans for organizations are billed for the period agreed when you subscribe.</li>
        <li>You can cancel at any time; the plan stays active until the end of the period already paid for. Fees for a period that has started are not refunded unless the agreement says otherwise.</li>
        <li>If you were charged twice or charged in error, tell us and we will refund the extra amount.</li>
      </ul>
      <h2>How to ask for a refund</h2>
      <p>Write to us from the <Link href="/contact?topic=SUPPORT">contact form</Link>, or sign in and raise a ticket under Help &amp; Support. Include the name on the account, the program or plan, and the payment date. Approved refunds are paid back to the original payment method.</p>
      <h2>Changes</h2>
      <p>We may update this policy and will post changes on this page. A refund request is handled under the policy in force on the date of payment.</p>
    </ProsePage>
  );
}
