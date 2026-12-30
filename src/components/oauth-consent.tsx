import { redirect, type ErrorComponentProps } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type OAuthDetails = {
  client?: { name?: string | null; client_uri?: string | null } | null;
  redirect_url?: string | null;
  redirect_to?: string | null;
};

type OAuthApi = {
  getAuthorizationDetails: (
    id: string,
  ) => Promise<{ data: OAuthDetails | null; error: Error | null }>;
  approveAuthorization: (id: string) => Promise<{ data: OAuthDetails | null; error: Error | null }>;
  denyAuthorization: (id: string) => Promise<{ data: OAuthDetails | null; error: Error | null }>;
};

// Supabase Auth's OAuth namespace is beta and may not be present in its types.
const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

/** Shared by /oauth/consent (canonical) and the legacy consent path. */
export const oauthConsentOptions = {
  // The browser session is not available during SSR.
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "",
  }),
  beforeLoad: async ({
    search,
    location,
  }: {
    search: { authorization_id: string };
    location: { pathname: string; searchStr: string };
  }) => {
    if (!search.authorization_id) throw new Error("Missing authorization_id");
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      throw redirect({
        to: "/auth",
        search: { next: location.pathname + location.searchStr },
      });
    }
  },
  loader: async ({ location }: { location: { searchStr: string } }) => {
    const authorizationId = new URLSearchParams(location.searchStr).get("authorization_id")!;
    const { data, error } = await oauth().getAuthorizationDetails(authorizationId);
    if (error) throw error;
    const immediate = data?.redirect_url ?? data?.redirect_to;
    if (immediate && !data?.client) throw redirect({ href: immediate });
    return data;
  },
  head: () => ({
    meta: [
      { title: "Authorize an app — LTReee" },
      {
        name: "description",
        content: "Review and approve an app's request to connect to your LTReee account.",
      },
      { property: "og:title", content: "Authorize an app — LTReee" },
      {
        property: "og:description",
        content: "Review and approve an app's request to connect to your LTReee account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <main className="flex min-h-screen items-center justify-center px-5 text-center">
      <p className="max-w-sm text-sm text-muted-foreground">
        Could not load this authorization request:{" "}
        {error instanceof Error ? error.message : String(error)}
      </p>
    </main>
  ),
};

export function OAuthConsent({
  details,
  authorizationId: authorization_id,
}: {
  details: OAuthDetails | null;
  authorizationId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientName = details?.client?.name ?? "An app";

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    const { data, error: failure } = approve
      ? await oauth().approveAuthorization(authorization_id)
      : await oauth().denyAuthorization(authorization_id);
    if (failure) {
      setBusy(false);
      setError(failure.message);
      return;
    }
    const target = data?.redirect_url ?? data?.redirect_to;
    if (!target) {
      setBusy(false);
      setError("No redirect returned by the authorization server.");
      return;
    }
    window.location.href = target;
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm rounded-2xl glass p-6 sm:p-8">
        <h1 className="break-words font-display text-xl font-semibold [overflow-wrap:anywhere]">Connect {clientName} to LTReee</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {clientName} will be able to read and edit your LTReee profile, links and Arena projects,
          generate embed code, and vote on leaderboard projects as you. You can disconnect it from
          the app you're connecting.
        </p>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex gap-3">
          <Button className="flex-1" disabled={busy} onClick={() => void decide(true)}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Approve
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            disabled={busy}
            onClick={() => void decide(false)}
          >
            Deny
          </Button>
        </div>
      </div>
    </main>
  );
}
