import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
      <Logo brand="site" />
      <div>
        <p className="text-sm font-semibold text-primary">404</p>
        <h1 className="mt-1 text-2xl font-semibold">We couldn&apos;t find that page</h1>
        <p className="mt-2 text-sm text-muted-foreground">It may have been moved, or you may not have access to it.</p>
      </div>
      <div className="flex gap-2"><Button asChild><Link href="/">Go home</Link></Button><Button asChild variant="outline"><Link href="/student/jobs">Browse jobs</Link></Button></div>
    </div>
  );
}
