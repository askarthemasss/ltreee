import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhoneFrame } from "@/components/PhoneFrame";
import { PublicProfileView } from "@/components/PublicProfileView";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MarketingFooter } from "@/components/MarketingLayout";

const TITLE = "Link in Bio Example — LTReee";
const DESCRIPTION =
  "See a real link in bio layout for a developer, and copy the structure for your own LTReee profile in two minutes.";
const URL = "https://ltreee.app/examples";

export const Route = createFileRoute("/examples")({
  head: () => ({
    meta: [
      { property: "og:image", content: "https://ltreee.app/og-image.jpg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "LTReee — one link, your whole orbit" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://ltreee.app/og-image.jpg" },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      {
        name: "keywords",
        content:
          "link in bio examples, linktree example, bio link page example, developer link in bio, portfolio links page, best link in bio layout",
      },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://ltreee.app/" },
            {
              "@type": "ListItem",
              position: 2,
              name: "Examples",
              item: "https://ltreee.app/examples",
            },
          ],
        }),
      },
    ],
  }),

  component: ExamplesPage,
});

const EXAMPLE_PROFILE = {
  username: "devexample",
  display_name: "Aria Chen",
  bio: "Full-stack engineer. TypeScript, Postgres and small tools that ship.",
  avatar_url: null,
  location: "Berlin, Germany",
  website_url: null,
};

const EXAMPLE_LINKS = [
  { id: "d1", title: "Portfolio", url: "https://example.com", platform: "website" },
  { id: "d2", title: "GitHub", url: "https://github.com/example", platform: "github" },
  { id: "d3", title: "LinkedIn", url: "https://linkedin.com/in/example", platform: "linkedin" },
  { id: "d4", title: "Résumé (PDF)", url: "https://example.com/resume", platform: "website" },
];

const TIPS = [
  "Lead with the project you most want people to open.",
  "Keep GitHub and LinkedIn adjacent so recruiters find both.",
  "Add a résumé or 'work with me' link at the bottom.",
];

function ExamplesPage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold">
          <span className="grid size-8 place-items-center rounded-full border border-primary/40 text-primary">
            <span className="size-2 rounded-full bg-primary" />
          </span>
          LTReee
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild size="sm">
            <Link to="/auth" search={{ mode: "signup" }}>
              Get started
            </Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-12 lg:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">Example</p>
            <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">
              A developer's link in bio
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Put the work first: a portfolio or standout repo at the top, then the places people
              can follow along or hire you.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
              {TIPS.map((t) => (
                <li key={t}>• {t}</li>
              ))}
            </ul>
            <Button asChild className="mt-7">
              <Link to="/auth" search={{ mode: "signup" }}>
                Create your LTReee
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <div className="flex justify-center">
            {/* Demo links point at placeholder URLs — intercept anchor clicks so
                visitors aren't redirected away from the example page. Copy
                buttons stopPropagation themselves, so they still work. */}
            <div
              onClickCapture={(e) => {
                const anchor = (e.target as HTMLElement).closest("a");
                if (anchor) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              <PhoneFrame>
                <PublicProfileView profile={EXAMPLE_PROFILE} links={EXAMPLE_LINKS} compact />
              </PhoneFrame>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
