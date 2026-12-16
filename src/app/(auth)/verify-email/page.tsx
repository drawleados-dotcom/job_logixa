import Link from "next/link";
import { redirect } from "next/navigation";
import { verifyEmail } from "@/lib/auth/service";
import { signInPath } from "@/lib/auth/portal-paths";
import { Button } from "@/components/ui/button";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let error: string | null = null;
  let role: string | undefined;
  if (!token) error = "Missing verification token.";
  else {
    try {
      role = (await verifyEmail(token)).role;
    } catch (e) {
      error = e instanceof Error ? e.message : "Verification failed";
    }
  }
  if (!error) redirect(signInPath(role, { verified: "1" }));
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Email verification failed</h1>
      <p className="text-sm text-muted-foreground">{error} Sign in to request a new link.</p>
      <Button asChild className="w-full"><Link href={signInPath()}>Go to sign in</Link></Button>
    </div>
  );
}
