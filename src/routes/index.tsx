import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Link2, Pencil, Share2, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhoneFrame } from "@/components/PhoneFrame";
import { PublicProfileView } from "@/components/PublicProfileView";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MarketingFooter } from "@/components/MarketingLayout";
import { useSession } from "@/hooks/useSession";

const TITLE = "LTReee — Free Link in Bio Page for All Your Links";
const DESCRIPTION =
  "Create a free link in bio page in two minutes. Put your portfolio, socials, projects and contact links on one simple, fast profile you can share anywhere.";
const URL = "https://ltreee.app/";

export const Route = createFileRoute("/")({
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
          "link in bio, link in bio page, bio link, linkinbio, link app, links app, linktree alternative, free link in bio, free bio link, one link for all socials, personal link page, micro website, links page, link hub, link list page, social media bio link, portfolio link page, developer portfolio link, instagram bio link, tiktok link in bio, youtube bio link, x bio link, bio link generator, bio link creator, make a link in bio, create link page, link tracking, link click analytics, embeddable links widget, links iframe, private links page, project showcase link, dark link in bio, link-in-bio leaderboard, developer leaderboard, developer arena, project showcase for developers, upvote developer projects, build in public, developer project discovery, embed analytics, link in bio analytics, private links manager, link page with projects",
      },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_US" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
      { name: "application-name", content: "LTReee" },
      {
        name: "robots",
        content: "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1",
      },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": "https://ltreee.app/#website",
              url: "https://ltreee.app/",
              name: "LTReee",
              description: DESCRIPTION,
            },
            {
              "@type": "SoftwareApplication",
              name: "LTReee",
              applicationCategory: "WebApplication",
              operatingSystem: "Any",
              url: "https://ltreee.app/",
              description: DESCRIPTION,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            },
          ],
        }),
      },
    ],
  }),
  component: Landing,
});

const EXAMPLE_PROFILE = {
  username: "askar",
  display_name: "Mohamed Askar",
  bio: "Product engineer. Building small, useful things on the internet.",
  avatar_url: null,
  location: "Chennai, India",
  website_url: null,
};

const EXAMPLE_LINKS = [
  { id: "1", title: "Portfolio", url: "https://example.com", platform: "website" },
  { id: "2", title: "GitHub", url: "https://github.com/example", platform: "github" },
  { id: "3", title: "LinkedIn", url: "https://linkedin.com/in/example", platform: "linkedin" },
  { id: "4", title: "Latest talk", url: "https://youtube.com/@example", platform: "youtube" },
];

const STEPS = [
  { icon: Sparkles, title: "Create", body: "Claim your username and add a name, bio and photo." },
  { icon: Link2, title: "Add", body: "Drop in every link worth sharing and put them in order." },
  {
    icon: Share2,
    title: "Share",
    body: "Publish and paste your one link anywhere people find you.",
  },
];

const BENEFITS = [
  { title: "One URL", body: "Everything you want people to find, behind a single address." },
  { title: "Easy to edit", body: "Change a link and your public page updates instantly." },
  { title: "Beautiful by default", body: "A professional profile without designing a website." },
  { title: "Share anywhere", body: "Social bios, resumes, emails, business cards, messages." },
];

const GUIDES = [
  {
    to: "/link-in-bio" as const,
    title: "What is a link in bio page?",
    body: "The idea behind one shareable URL, and how to build one in two minutes.",
  },
  {
    to: "/free-link-in-bio" as const,
    title: "Free link in bio",
    body: "Everything included at no cost: unlimited links, analytics, embeds and more.",
  },
  {
    to: "/instagram-bio-link" as const,
    title: "Add a link to your Instagram bio",
    body: "Step by step for Instagram, and the same link for TikTok, YouTube and X.",
  },
  {
    to: "/linktree-alternative" as const,
    title: "Linktree alternative",
    body: "A side-by-side look at what LTReee does differently, and for free.",
  },
  {
    to: "/developers" as const,
    title: "For developers",
    body: "Turn your page into a project showcase with demos, repos and tracking.",
  },
  {
    to: "/leaderboard" as const,
    title: "Developer leaderboard",
    body: "Community-ranked projects from LTReee developers. Sign in and upvote your favourites.",
  },
  {
    to: "/examples" as const,
    title: "Examples",
    body: "See a real profile layout you can copy for your own page.",
  },
];

/** Demo profile with placeholder links: intercept anchor clicks so visitors
 *  are not sent to example.com / placeholder social profiles. Copy buttons are
 *  allowed through so they still work. Same approach as /examples. */
function ExamplePhone() {
  return (
    <div
      onClickCapture={(e) => {
        const target = e.target as HTMLElement;
        // Let buttons (e.g. Copy) inside demo cards handle their own clicks.
        if (target.closest("button")) return;
        const anchor = target.closest("a");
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
  );
}

function Landing() {
  const { isAuthenticated } = useSession();

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-6">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 font-display text-lg font-semibold"
        >
          <span className="grid size-8 place-items-center rounded-full border border-primary/40 text-primary">
            <span className="size-2 rounded-full bg-primary" />
          </span>
          LTReee
        </Link>
        <nav className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          {isAuthenticated ? (
            <Button asChild size="sm">
              <Link to="/dashboard">Go to dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="px-2.5 sm:px-4">
                <Link to="/auth">Log in</Link>
              </Button>
              <Button asChild size="sm" className="px-2.5 sm:px-4">
                <Link to="/auth" search={{ mode: "signup" }}>
                  Create your LTReee
                </Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl gap-12 px-5 pb-16 pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full glass px-3 py-1 text-xs text-muted-foreground">
              <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
              Your corner of the universe
            </p>
            <h1 className="mt-5 text-balance font-display text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              <span className="text-gradient">One link.</span> Your whole universe.
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              Bring your portfolio, socials, projects, and everything you want to share into one
              simple profile.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                {isAuthenticated ? (
                  <Link to="/dashboard">
                    Go to dashboard
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link to="/auth" search={{ mode: "signup" }}>
                    Create your LTReee
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </Button>

              <Button asChild size="lg" variant="secondary">
                <Link to="/leaderboard">
                  <Trophy className="size-4" aria-hidden="true" />
                  Check out the leaderboard
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Free. Set up in about two minutes.</p>
          </div>

          <div className="justify-self-center">
            <ExamplePhone />
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 pb-4" aria-label="Developer leaderboard">
          <Link
            to="/leaderboard"
            className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl glass-strong px-6 py-5 transition-colors hover:bg-accent/10 sm:px-8"
          >
            <div className="flex items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-primary/40 text-primary">
                <Trophy className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-semibold sm:text-xl">
                  Developer leaderboard
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Projects ranked by the community. See who's on top — and push your favourites up.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 text-sm font-medium text-primary">
              View leaderboard
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </Link>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-16" aria-labelledby="how">
          <h2 id="how" className="font-display text-2xl font-semibold sm:text-3xl">
            Create → Add → Share
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <div key={step.title} className="rounded-2xl glass p-6">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary/70 text-primary">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">
                  <span className="text-muted-foreground">{i + 1}. </span>
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="example"
          className="mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-16"
          aria-labelledby="example-heading"
        >
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 id="example-heading" className="font-display text-2xl font-semibold sm:text-3xl">
                This is what people see
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
                A calm, fast page built for phones first — because most people will open your link
                from a social app. No clutter, no noise, just the things you want found.
              </p>
              <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
                <li>• Works beautifully with just two or three links</li>
                <li>• Loads instantly, even on slow connections</li>
                <li>• Large, comfortable touch targets</li>
              </ul>
            </div>
            <div className="justify-self-center">
              <ExamplePhone />
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-5 py-16" aria-labelledby="why">
          <h2 id="why" className="font-display text-2xl font-semibold sm:text-3xl">
            Why LTReee
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((b) => (
              <div key={b.title} className="rounded-2xl glass p-6">
                <h3 className="text-base font-semibold">{b.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-4xl px-5 py-16">
          <div className="rounded-3xl glass-strong px-6 py-12 text-center sm:px-12">
            <Pencil className="mx-auto size-6 text-primary" aria-hidden="true" />
            <h2 className="mt-4 text-balance font-display text-2xl font-semibold sm:text-3xl">
              Build your corner of the universe
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm text-muted-foreground sm:text-base">
              Share one link. Let people find the rest.
            </p>
            <Button asChild size="lg" className="mt-7">
              {isAuthenticated ? (
                <Link to="/dashboard">
                  Go to dashboard
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ) : (
                <Link to="/auth" search={{ mode: "signup" }}>
                  Create your LTReee
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              )}
            </Button>
          </div>
        </section>
        <section className="mx-auto w-full max-w-6xl px-5 pb-16" aria-labelledby="guides">
          <h2 id="guides" className="font-display text-2xl font-semibold sm:text-3xl">
            Guides
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {GUIDES.map((g) => (
              <Link
                key={g.to}
                to={g.to}
                className="rounded-2xl glass p-5 transition-colors hover:bg-accent/10"
              >
                <h3 className="text-base font-semibold">{g.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{g.body}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
