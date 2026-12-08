import { firebasePasswordResetConfig } from "@/lib/firebase/config";
import { ForgotPasswordForm } from "./form";

export const dynamic = "force-dynamic"; // Firebase is configured at run time

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm firebase={firebasePasswordResetConfig()} />;
}
