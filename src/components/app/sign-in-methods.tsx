"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProviderIcon, PROVIDER_NAME, isProviderId, providerErrorMessage, type ProviderId } from "@/components/auth/provider-buttons";
import { unlinkIdentityAction } from "@/server/actions/auth";

type Connected = { provider: ProviderId; email: string | null };

/** Google / Microsoft / LinkedIn / GitHub accounts connected for sign-in; connect goes through the provider and back here. */
export function SignInMethods({ providers, connected, hasPassword }: { providers: ProviderId[]; connected: Connected[]; hasPassword: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = React.useTransition();

  // Result of a connect round-trip (?connected= / ?oauth_error=), shown once, then removed from the URL.
  React.useEffect(() => {
    const ok = params.get("connected");
    const error = providerErrorMessage(params.get("oauth_error") ?? undefined, params.get("provider") ?? undefined);
    if (!ok && !error) return;
    if (isProviderId(ok)) toast.success(`${PROVIDER_NAME[ok]} connected. You can now sign in with it.`);
    if (error) toast.error(error);
    router.replace(pathname, { scroll: false });
  }, [params, pathname, router]);

  const disconnect = (p: ProviderId) => start(async () => {
    const r = await unlinkIdentityAction(p);
    if (r.ok) { toast.success(`${PROVIDER_NAME[p]} disconnected`); router.refresh(); } else toast.error(r.error);
  });
  const only = !hasPassword && connected.length <= 1;
  const all = [...new Set<ProviderId>([...providers, ...connected.map((c) => c.provider)])];

  return (
    <ul className="divide-y">
      {all.map((p) => {
        const c = connected.find((x) => x.provider === p);
        return (
          <li key={p} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
            <ProviderIcon provider={p} />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-medium">{PROVIDER_NAME[p]}</div>
              {c ? (
                <div className="flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3 w-3 shrink-0" /><span className="truncate">Connected{c.email ? ` as ${c.email}` : ""}</span></div>
              ) : <div className="text-xs text-muted-foreground">Not connected</div>}
            </div>
            {c ? (
              <Button size="sm" variant="outline" loading={pending} disabled={only} title={only ? "Set a password first, so you can still sign in" : undefined} onClick={() => disconnect(p)}>Disconnect</Button>
            ) : providers.includes(p) ? (
              <Button asChild size="sm" variant="outline"><a href={`/auth/oauth/${p}?intent=link&next=${encodeURIComponent(pathname)}`}>Connect</a></Button>
            ) : null}
          </li>
        );
      })}
      {only && <li className="pt-3 text-xs text-muted-foreground">This is your only way to sign in. Set a password before disconnecting it.</li>}
    </ul>
  );
}
