import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { PublicProfileView } from "@/components/PublicProfileView";
import { ArenaView } from "@/components/arena/ArenaView";
import { avatarSrc } from "@/lib/avatar";
import { getPublicProfile } from "@/lib/public-profile.functions";
import { getArenaEventToken } from "@/lib/arena-event.functions";
import { profileUrl } from "@/lib/site-url";

type ProfileSearch = { view?: "arena" };

export const Route = createFileRoute("/$username")({
  validateSearch: (search: Record<string, unknown>): ProfileSearch =>
    search["view"] === "arena" ? { view: "arena" } : {},
  loaderDeps: ({ search }: { search: ProfileSearch }) => ({ view: search.view }),
  loader: async ({ params, deps }) => {
    const profile = await getPublicProfile({ data: { username: params.username } });
    if (!profile) throw notFound();
    const arenaTrackingToken =
      deps.view === "arena" && (profile.projects?.length ?? 0) > 0
        ? await getArenaEventToken({ data: { username: params.username } })
        : null;
    return { profile, view: deps.view, arenaTrackingToken };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [{ title: "Profile unavailable — LTReee" }, { name: "robots", content: "noindex" }],
      };
    }
    const { profile } = loaderData;
    const name = profile.display_name || `@${profile.username}`;
    const description = profile.bio || `All of ${name}'s links in one place, on LTReee.`;
    const sameAs = (profile.links ?? []).map((link) => link.url).filter(Boolean);
    const projects = profile.projects ?? [];
    const isArena = loaderData.view === "arena" && projects.length > 0;
    const url = isArena
      ? `${profileUrl(profile.username)}?view=arena`
      : profileUrl(profile.username);
    const baseDescription = isArena
      ? `${name}'s Developer's Arena on LTReee — ${projects.length} project${projects.length === 1 ? "" : "s"} with live demos and source code.`
      : projects.length
        ? `${description} Explore ${projects.length} project${projects.length === 1 ? "" : "s"} in their Developer's Arena.`
        : description;
    const fullDescription =
      !isArena && profile.seo_description ? profile.seo_description : baseDescription;
    const title = isArena
      ? `${name} — Developer's Arena — LTReee`
      : profile.seo_title || `${name} — LTReee`;
    const profileAvatar = avatarSrc(profile.avatar_url);
    const socialImage = profileAvatar
      ? new URL(profileAvatar, "https://ltreee.app").toString()
      : "https://ltreee.app/og-image.jpg";
    return {
      meta: [
        { title },
        { name: "description", content: fullDescription },
        { property: "og:title", content: title },
        { property: "og:description", content: fullDescription },
        { property: "og:type", content: "profile" },
        { property: "og:url", content: url },
        { property: "og:image", content: socialImage },
        { property: "og:image:alt", content: `${name}'s LTReee profile` },
        { property: "profile:username", content: profile.username },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: socialImage },
        { name: "twitter:image:alt", content: `${name}'s LTReee profile` },
        { name: "ltreee:profile", content: profileUrl(profile.username) },
      ],
      links: [
        { rel: "canonical", href: url },
        { rel: "shortlink", href: profileUrl(profile.username) },
      ],

      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            url,
            mainEntity: {
              "@type": "Person",
              name,
              alternateName: `@${profile.username}`,
              ...(profile.bio ? { description: profile.bio } : {}),
              ...(profile.location ? { address: profile.location } : {}),
              ...(sameAs.length ? { sameAs } : {}),
              ...(projects.length
                ? {
                    subjectOf: projects.map((p) => ({
                      "@type": "CreativeWork",
                      name: p.title,
                      ...(p.description ? { description: p.description } : {}),
                      ...(p.demo_url ? { url: p.demo_url } : {}),
                    })),
                  }
                : {}),
            },
          }),
        },
      ],
    };
  },
  errorComponent: ProfileUnavailable,
  notFoundComponent: ProfileMissing,
  component: PublicProfilePage,
});

function PublicProfilePage() {
  const { profile, arenaTrackingToken } = Route.useLoaderData();
  const { view } = Route.useSearch();
  const projects = profile.projects ?? [];
  const hasArena = projects.length > 0;
  const active = hasArena && view === "arena" ? "arena" : "links";

  return (
    <div className={active === "arena" ? "relative" : "px-5 pt-8 sm:pt-10"}>
      {hasArena ? (
        <nav
          aria-label="Profile sections"
          className={`z-20 mx-auto flex w-fit items-center gap-1 rounded-full glass p-1 ${
            active === "arena" ? "absolute left-1/2 top-5 -translate-x-1/2" : ""
          }`}
        >
          <Link
            to="/$username"
            params={{ username: profile.username }}
            search={{}}
            replace
            className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
              active === "links"
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Links
          </Link>
          <Link
            to="/$username"
            params={{ username: profile.username }}
            search={{ view: "arena" }}
            replace
            className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
              active === "arena"
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Arena
          </Link>
        </nav>
      ) : null}

      {active === "arena" ? (
        <div className="w-full">
          <ArenaView
            username={profile.username}
            trackingToken={arenaTrackingToken}
            displayName={profile.display_name}
            projects={projects}
          />
        </div>
      ) : (
        <div className="-mx-5">
          <PublicProfileView profile={profile} links={profile.links} />
        </div>
      )}
    </div>
  );
}

function ProfileMissing() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5 text-center">
      <div className="max-w-sm">
        <h1 className="font-display text-2xl font-semibold">Nothing in this orbit yet</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This profile isn't published yet. If it's yours, publish it from your dashboard to make it
          public.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Publish settings
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            Create your LTReee
          </Link>
        </div>
      </div>
    </main>
  );
}

function ProfileUnavailable() {
  const router = useRouter();
  return (
    <main className="flex min-h-screen items-center justify-center px-5 text-center">
      <div className="max-w-sm">
        <h1 className="font-display text-2xl font-semibold">Profile temporarily unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We could not load this profile right now. Please try again shortly.
        </p>
        <button
          type="button"
          className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground"
          onClick={() => void router.invalidate()}
        >
          Try again
        </button>
        <Link to="/" className="ml-3 text-sm">
          Home
        </Link>
      </div>
    </main>
  );
}
