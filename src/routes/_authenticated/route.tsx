import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { ownerCanRender } from "@/lib/owner-query";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    // A stored session is authoritative for rendering the shell. getUser() can
    // fail transiently (offline, slow token refresh, brokered preview storage)
    // and must not bounce an already signed-in user to /auth.
    const { data: sessionResult } = await supabase.auth.getSession();
    if (sessionResult.session?.user) {
      return { user: sessionResult.session.user };
    }

    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) {
      return { user: data.user };
    }

    // Retry once: the session may still be hydrating right after a redirect.
    await new Promise((resolve) => setTimeout(resolve, 250));
    const { data: retry } = await supabase.auth.getSession();
    if (retry.session?.user) {
      return { user: retry.session.user };
    }

    throw redirect({
      to: "/auth",
      search: { next: location.pathname + location.searchStr },
    });
  },
  component: AuthenticatedOutlet,
});

function AuthenticatedOutlet() {
  const { user } = Route.useRouteContext();
  const { session, loading } = useSession();
  // Auth events may arrive before the async route guard has finished
  // reloading the new account. Never render the old owner's private outlet.
  if (!ownerCanRender(user.id, session?.user.id ?? null, loading)) {
    return (
      <div role="status" className="grid min-h-screen place-items-center text-muted-foreground">
        <div className="space-y-3 text-center">
          <p>{loading || session ? "Checking session…" : "Your session is unavailable."}</p>
          {!loading && !session && (
            <Link to="/auth" className="text-primary underline">
              Sign in again
            </Link>
          )}
        </div>
      </div>
    );
  }
  return <Outlet key={user.id} />;
}
