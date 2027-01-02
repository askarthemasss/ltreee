import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingLayout } from "@/components/MarketingLayout";

const TITLE = "Instagram Bio Link: How to Add Links & Share More | LTReee";
const DESCRIPTION =
  "Learn how to add a link to your Instagram bio on iPhone or Android, manage multiple links, and fix common problems. Create a free bio link page with LTReee.";
const URL = "https://ltreee.app/instagram-bio-link";

const STEPS = [
  {
    name: "Open your Instagram profile",
    text: "Open the Instagram app and tap your profile picture in the bottom-right corner to go to your profile.",
  },
  {
    name: "Tap Edit profile",
    text: "Tap Edit profile near the top of your profile.",
  },
  {
    name: "Add an external link",
    text: "Tap Links, then Add external link on iPhone or Add link on Android.",
  },
  {
    name: "Paste your URL and save",
    text: "Paste the full URL, including https://, add a clear title if prompted, then tap Done and go back to save your changes.",
  },
];

export const Route = createFileRoute("/instagram-bio-link")({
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
          "instagram bio link, link in bio instagram, how to add a link to instagram bio, multiple instagram bio links",
      },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: URL },
      { property: "og:type", content: "article" },
      { property: "og:locale", content: "en_US" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
      { name: "robots", content: "index, follow, max-snippet:-1, max-image-preview:large" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Article",
              headline: TITLE,
              description: DESCRIPTION,
              mainEntityOfPage: URL,
              publisher: { "@type": "Organization", name: "LTReee", url: "https://ltreee.app/" },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: "https://ltreee.app/" },
                { "@type": "ListItem", position: 2, name: "Instagram bio link", item: URL },
              ],
            },
            {
              "@type": "HowTo",
              name: "How to add a link in your Instagram bio",
              step: STEPS.map((s) => ({
                "@type": "HowToStep",
                name: s.name,
                text: s.text,
              })),
            },
          ],
        }),
      },
    ],
  }),
  component: InstagramBioLinkPage,
});

function InstagramBioLinkPage() {
  return (
    <MarketingLayout>
      <article className="max-w-none">
        <h1 className="text-balance font-display text-3xl font-semibold sm:text-4xl">
          Instagram bio link: how to add a link and share more
        </h1>
        <p className="mt-5 text-base leading-relaxed text-muted-foreground">
          <strong className="text-foreground">Quick answer:</strong> open your Instagram profile,
          tap <strong className="text-foreground">Edit profile → Links → Add external link</strong>,
          paste your URL, and tap <strong className="text-foreground">Done</strong>. Your link will
          appear on your profile.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          These steps are for the Instagram app on iPhone and Android. Button names can vary
          slightly by app version. On Android, look for{" "}
          <strong className="text-foreground">Add link</strong>.
        </p>

        <nav
          aria-label="In this Instagram guide"
          className="mt-6 rounded-2xl border border-border p-5"
        >
          <p className="font-display text-sm font-semibold">In this guide</p>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <li>
              <a
                href="#meaning"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                What does link in bio mean?
              </a>
            </li>
            <li>
              <a
                href="#add-link"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                How to add an Instagram bio link
              </a>
            </li>
            <li>
              <a
                href="#multiple-links"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Multiple links or one link page?
              </a>
            </li>
            <li>
              <a
                href="#troubleshooting"
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Fix common bio link problems
              </a>
            </li>
          </ul>
        </nav>

        <h2 id="meaning" className="mt-10 scroll-mt-6 font-display text-2xl font-semibold">
          What does “link in bio” mean on Instagram?
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          A link in bio is a website link on an Instagram profile. When a creator says “link in
          bio,” open their profile and look for the website link below their introduction. It can
          lead directly to a shop, article or video, or to a page with several destinations. If
          there are several links, open the list and choose the one you need.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          This guide covers website links on your profile, rather than a link to your Instagram
          profile itself. New to link pages? Read our{" "}
          <Link to="/link-in-bio" className="text-primary underline underline-offset-4">
            link in bio guide
          </Link>
          .
        </p>

        <h2 id="add-link" className="mt-10 scroll-mt-6 font-display text-2xl font-semibold">
          How to add a link to your Instagram bio on iPhone or Android
        </h2>
        <ol className="mt-4 space-y-4 text-sm leading-relaxed text-muted-foreground">
          {STEPS.map((s, i) => (
            <li key={s.name}>
              <strong className="text-foreground">
                {i + 1}. {s.name}.
              </strong>{" "}
              {s.text}
            </li>
          ))}
        </ol>

        <h2 id="multiple-links" className="mt-10 scroll-mt-6 font-display text-2xl font-semibold">
          Multiple Instagram bio links or one link page?
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Instagram currently supports up to five website links on a profile. If you want one
          easy-to-remember address for your shop, latest video, portfolio and newsletter, create a
          free LTReee page. Your page lives at <code>ltreee.app/yourname</code>. Use Instagram’s own
          links when a short list of destinations is enough; use a link page when you want an
          introduction, custom link titles and one address you can keep updating.
        </p>
        <ol className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
          <li>
            <strong className="text-foreground">1. Create your page.</strong> Sign up free, choose
            your username and add the destinations you want people to reach.
          </li>
          <li>
            <strong className="text-foreground">2. Put the important link first.</strong> Reorder
            your links in the dashboard so visitors see your current priority immediately.
          </li>
          <li>
            <strong className="text-foreground">3. Copy your page address.</strong> Paste your full
            LTReee URL into Instagram using the steps above. Update the page later without changing
            the link in your bio.
          </li>
        </ol>

        <h3 className="mt-6 font-display text-lg font-semibold">
          How to reorder or remove Instagram bio links
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          In Instagram, go to Edit profile → Links → Options → Reorder links, then drag your links
          into the order you want. Save with Done on iPhone or Accept on Android, then go back. To
          delete a website link, tap it in Links and choose Remove link. This changes your Instagram
          links, not the links inside your LTReee page.
        </p>

        <h2 id="troubleshooting" className="mt-10 scroll-mt-6 font-display text-2xl font-semibold">
          Instagram bio link not working? Check these first
        </h2>
        <div className="mt-4 space-y-5 text-sm leading-relaxed text-muted-foreground">
          <section>
            <h3 className="font-display text-lg font-semibold text-foreground">
              I don’t see Links or Add external link
            </h3>
            <p className="mt-2">
              Use the iPhone or Android app: Instagram’s Help Center lists this feature as
              unavailable on computers. On Android, choose Add link; on iPhone, choose Add external
              link. If neither appears, check that your app is up to date.
            </p>
          </section>
          <section>
            <h3 className="font-display text-lg font-semibold text-foreground">
              My link will not save
            </h3>
            <p className="mt-2">
              Paste a complete URL, including <code>https://</code>, and remove any spaces. Tap
              Done, then return to your profile to check that the link is listed.
            </p>
          </section>
          <section>
            <h3 className="font-display text-lg font-semibold text-foreground">
              My link opens the wrong page
            </h3>
            <p className="mt-2">
              Open the URL in a browser first to check it. For an LTReee page, make sure the profile
              is published and copy the full <code>ltreee.app/yourname</code> address from your
              dashboard.
            </p>
          </section>
          <section>
            <h3 className="font-display text-lg font-semibold text-foreground">
              Can people see my website link?
            </h3>
            <p className="mt-2">
              Yes. Instagram says website links on your profile are visible to anyone, on or off
              Instagram. Only share contact details and other information that you intend to make
              public.
            </p>
          </section>
        </div>

        <h2 className="mt-10 font-display text-2xl font-semibold">What to put on your link page</h2>
        <ul className="mt-4 space-y-2 text-sm leading-relaxed text-muted-foreground">
          <li>• Put your most important destination first.</li>
          <li>• Use clear titles such as "Shop", "Latest video" or "Book a call".</li>
          <li>• Add a short introduction so visitors know they are in the right place.</li>
          <li>• Share contact details only if you want them public; they are off by default.</li>
        </ul>

        <h2 className="mt-10 font-display text-2xl font-semibold">
          Use the same link on TikTok, YouTube and X
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Your LTReee page is a URL, so you can also use it in a TikTok bio, a YouTube channel
          description, an X profile, a LinkedIn contact field or an email signature. Change a
          destination once in your dashboard and every place you shared the page points to the
          updated content.
        </p>

        <h2 className="mt-10 font-display text-2xl font-semibold">Instagram bio link examples</h2>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Match your invitation to the destination people will find. For example, use “Shop the new
          collection — link in bio” when your shop is first, “Watch the full tutorial — link in bio”
          for a video, or “See my projects — link in bio” for a portfolio. These are sample
          captions, not real creator testimonials. Keep your link titles just as clear so visitors
          can choose the right page.
        </p>

        <h2 className="mt-10 font-display text-2xl font-semibold">Is LTReee free?</h2>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Yes — see what is included on the{" "}
          <Link to="/free-link-in-bio" className="text-primary underline-offset-4 hover:underline">
            free link in bio
          </Link>{" "}
          page, or look at a{" "}
          <Link to="/examples" className="text-primary underline-offset-4 hover:underline">
            finished example
          </Link>{" "}
          first.
        </p>
        <p className="mt-8 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
          Instagram instructions checked on January 2, 2027 against the{" "}
          <a
            href="https://help.instagram.com/362497417173378"
            className="underline underline-offset-4"
          >
            Instagram Help Center
          </a>
          . Instagram’s interface can change; check its current instructions if your screen differs.
          LTReee is independent of Instagram and Meta.
        </p>
      </article>
    </MarketingLayout>
  );
}
