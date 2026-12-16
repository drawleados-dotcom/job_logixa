import { firebasePasswordResetConfig } from "@/lib/firebase/config";
import { ForgotPasswordForm } from "./form";

export const dynamic = "force-dynamic"; // Firebase is configured at run time

/** `as`: the sign-in page they came from, to go back to. */
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  return <ForgotPasswordForm firebase={firebasePasswordResetConfig()} as={(await searchParams).as} />;
}
