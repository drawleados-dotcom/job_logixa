import Link from "next/link";
import { redirect } from "next/navigation";
import { verifyEmail } from "@/lib/auth/service";
import { Button } from "@/components/ui/button";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let error: string | null = null;
  if (!token) error = "Missing verification token.";
  else {
    try {
      await verifyEmail(token);
    } catch (e) {
      error = e instanceof Error ? e.message : "Verification failed";
    }
  }
  if (!error) redirect("/login?verified=1");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Email verification failed</h1>
      <p className="text-sm text-muted-foreground">{error} Sign in to request a new link.</p>
      <Button asChild className="w-full"><Link href="/login">Go to sign in</Link></Button>
    </div>
  );
}
