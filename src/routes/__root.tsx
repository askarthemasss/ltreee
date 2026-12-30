import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { Toaster } from "@/components/ui/sonner";
import { StarBackground } from "@/components/StarBackground";
import { supabase } from "@/integrations/supabase/client";
import { isOwnerBoundary, OWNER_QUERY_PREFIX } from "@/lib/owner-query";
import { oauthReturnPath } from "@/lib/oauth-return-path";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-bold">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Lost in space</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This page doesn't exist, or the profile isn't published yet.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. Try again or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-input px-4 py-2 text-sm font-medium transition-colors hover:bg-accent/20"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "google-site-verification", content: "z4JQxzPx3RZMM0hifRbLhsPASFGACKT8hwOEF0GBNm0" },
      { name: "google-site-verification", content: "-fLg5Gm83-y6gIIaOSOBTmdeBMQDnR-TJQfWGsJTK3M" },
      { property: "og:site_name", content: "LTReee" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_US" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#010204" },
      { name: "application-name", content: "LTReee" },
      { name: "apple-mobile-web-app-title", content: "LTReee" },
      { name: "author", content: "LTReee" },
      {
        name: "robots",
        // The authenticated branch is client-only (ssr:false), so its page
        // head cannot override root metadata on an initial server response.
        content: matches.some(({ routeId }) => routeId.startsWith("/_authenticated"))
          ? "noindex, nofollow"
          : "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          "@id": "https://ltreee.app/#organization",
          name: "LTReee",
          url: "https://ltreee.app/",
          logo: "https://ltreee.app/favicon.png",
          description:
            "LTReee is a free link in bio tool: one page for your links, projects, socials and contact details.",
        }),
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml", sizes: "any" },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "64x64" },
      { rel: "shortcut icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/site.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600&family=Rubik:wght@400;500;600&family=Space+Grotesk:wght@500;600;700&family=Space+Mono:wght@400;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('ltreee-theme');if(t==='light'){document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';}}catch(e){}",
          }}
        />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    let redirecting = false;
    let observedOwner: string | null | undefined;

    async function redirectAfterOAuth() {
      if (cancelled || redirecting || window.location.pathname !== "/") return;

      const destination = sessionStorage.getItem("ltreee-auth-redirect");
      if (!destination) return;
      const safeDestination = oauthReturnPath(destination);

      const { data } = await supabase.auth.getUser();
      if (cancelled || redirecting || !data.user) return;

      redirecting = true;
      sessionStorage.removeItem("ltreee-auth-redirect");
      void router.navigate({ href: safeDestination, replace: true });
    }

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const nextOwner = session?.user.id ?? null;
      const ownerChanged = isOwnerBoundary(observedOwner, nextOwner, event);
      observedOwner = nextOwner;
      if (ownerChanged) {
        // Remove private cache immediately, including signout from another
        // tab. Owner-keyed queries and mutation callbacks cannot repopulate
        // another user's query while a previous request settles.
        void queryClient.cancelQueries({ queryKey: OWNER_QUERY_PREFIX });
        queryClient.removeQueries({ queryKey: OWNER_QUERY_PREFIX });
      }
      if (event === "INITIAL_SESSION") return;
      if (
        !ownerChanged &&
        event !== "SIGNED_IN" &&
        event !== "SIGNED_OUT" &&
        event !== "USER_UPDATED"
      )
        return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      if (event === "SIGNED_IN") void redirectAfterOAuth();
    });

    void redirectAfterOAuth();
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <StarBackground />
      <Outlet />
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
