# LTReee

**One link. Your whole orbit.**

LTReee is a link-in-bio platform for people who build things. Every account gets a fast, shareable profile with links, contact details, and an optional **Developer's Arena** for showcasing projects — live demos, repositories, tags, and per-project analytics.

- Primary: [ltreee.app](https://ltreee.app) (existing Lovable Cloud deployment).
- Current Lovable address: [ltreee.lovable.app](https://ltreee.lovable.app).
- Secondary existing Vercel alias: [link-orbit-hub.vercel.app](https://link-orbit-hub.vercel.app) (runtime repair merged; deployment pending free quota).

## Features

- **Public profile** at `/:username` with links, bio, avatar, location, website, and contact details.
- **Developer's Arena** at `/:username?view=arena` — project cards with covers, demos, repos, tags, and a deep-space visual theme.
- **Link management** with drag-and-drop ordering, visibility toggles, private links, and URL validation.
- **Profile editor** with debounced autosave and a live preview.
- **Embeddable widget** at `/embed/:username` with configurable layouts and themes.
- **Analytics** record embed views, link clicks, project views, and demo/repo clicks when tracking requests succeed; network failures, blocked scripts or retries can affect counts.
- **Public leaderboard** with per-project upvotes and downvotes.
- **Agent integrations** at `/mcp`: LTReee's own OAuth-protected MCP server (see [docs/mcp.md](docs/mcp.md)) with profile, link, Arena, leaderboard and embed-code tools; browser-local tools are also available on the Arena and embed screens.
- **AI-assisted SEO** for profile titles and descriptions.
- **Private storage** for avatars and project covers. Public media endpoints check the currently published profile before serving and set cache headers; previously cached media can remain visible until caches expire (max-age 300 seconds with stale-while-revalidate up to 86400 seconds).
- **SEO-ready** metadata, structured data, sitemap, and `noindex` on private pages.

## Tech stack

| Layer            | Technology                                        |
| ---------------- | ------------------------------------------------- |
| Framework        | React 19, TanStack Start, TanStack Router         |
| Data fetching    | TanStack Query                                    |
| Styling          | Tailwind CSS 4, Radix UI, shadcn-style components |
| Backend          | Supabase (Postgres, Auth, Storage)                |
| Server functions | TanStack Start `createServerFn`                   |
| AI               | Vercel AI SDK with an OpenAI-compatible API       |
| Build            | Vite 8, Nitro (Cloudflare module preset)          |
| Language         | TypeScript                                        |
| Data validation  | Zod, PostgreSQL constraints and RLS              |
| Testing / CI     | Node test runner, ESLint, TypeScript, GitHub Actions and disposable PostgreSQL |

## Architecture

```mermaid
flowchart TB
  Visitor["Visitor · published profile, embed, leaderboard"] --> App["React 19 · TanStack Start SSR"]
  Owner["Signed-in owner · profile and arena editor"] --> App
  App -->|"browser publishable key + session"| Auth["Supabase Auth"]
  App -->|"RLS-scoped data"| DB[("Supabase PostgreSQL")]
  App -->|"server functions"| Server["TanStack Start · authenticated and public handlers"]
  Server -->|"published-media checks"| Storage[("Private Supabase Storage")]
  Server -->|"tracking, ranking, validated reads"| DB
  Server -->|"authenticated SEO request"| Gate["Durable SEO admission · reserve / finalize RPC"]
  Gate <--> DB
  Gate -->|"only admitted requests"| AI["OpenAI-compatible AI SDK · server key"]
  Build["Vite 8 · Nitro build"] --> App
  CI["GitHub Actions · isolated DB + synthetic HTTP checks"] --> Build
```

**Repository architecture, not a rollout claim:** the existing primary is Lovable Cloud; a Vercel runtime build exists in source, and the default Nitro preset is Cloudflare-compatible. New migrations and a compatible hosted release remain deferred. AI calls require verified authentication and admission; routine tests use fixtures and never call the provider.

## Getting started

### Prerequisites

- Node.js 22.12+ (CI pins 22.24.0 in `.node-version`; the installed Vite 8 requires Node >=22.12 on the Node 22 line)
- npm 10+
- A dedicated isolated Supabase development project, or the Supabase CLI and Docker for a local instance
- PostgreSQL client tools (`psql`) for read-only checks and isolated migration verification

### Install

```bash
npm ci
```

### Environment

A clean checkout contains only `.env.example`. Copy it to `.env.local` and fill in the URL and keys for your separate local/development Supabase project. Never copy production keys into a test environment. Vite reads `.env.local` for browser variables; provide server-only values to the server process using its environment or trusted local configuration. `cp .env.example .env.local` creates placeholders only. Never put server secrets in a `VITE_`-prefixed variable — those are embedded in the browser bundle.

| Variable                        | Required        | Scope           | Purpose                                                                                 |
| ------------------------------- | --------------- | --------------- | --------------------------------------------------------------------------------------- |
| `SUPABASE_URL`                  | Yes             | Server + client | Supabase project URL                                                                    |
| `SUPABASE_PUBLISHABLE_KEY`      | Yes             | Server + client | Supabase publishable (anon) key                                                         |
| `VITE_SUPABASE_URL`             | Yes             | Browser         | Same URL, exposed to Vite                                                               |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes             | Browser         | Same publishable key, exposed to Vite                                                   |
| `SUPABASE_PROJECT_ID` / `VITE_SUPABASE_PROJECT_ID` | Optional | Server / browser | Project reference for local tooling/configuration; keep consistent with the selected development project. |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server features | Server only     | Admin client for tracking, storage proxies, and username checks. **Never expose this.** |
| `EMBED_TRACK_SECRET`            | Embed analytics | Server only     | HMAC key for short-lived embed tokens. Generate with `openssl rand -base64 32`.         |
| `OPENAI_API_KEY`                | AI SEO          | Server only     | API key for the OpenAI-compatible provider                                              |
| `OPENAI_BASE_URL`               | No              | Server only     | Defaults to `https://api.openai.com/v1`                                                 |
| `OPENAI_MODEL`                  | No              | Server only     | Defaults to `gpt-4o-mini`                                                               |
| `DATABASE_URL`                  | Migrations      | Local only      | Postgres connection string for Drizzle tooling                                          |

### AI SEO admission

AI-assisted SEO requires a verified authenticated, non-anonymous account and server-only `OPENAI_API_KEY` plus the service-role Supabase client. The database atomically admits at most 5 attempts per user per UTC day and 50 per app per UTC day, with 1 concurrent active reservation per user and 2 app-wide by default. Configure server-only `SEO_DAILY_USER_LIMIT` (1–20), `SEO_DAILY_GLOBAL_LIMIT` (1–200), and `SEO_GLOBAL_CONCURRENCY` (1–4); unset/empty selects defaults, invalid values deny generation. Keep these settings consistent across workers. Missing migration or RPC failure fails closed before any paid request. Quota denials indicate when to retry.

Each admitted request counts even if the provider fails or disconnects. Successful provider calls release their lease; ambiguous failures expire after 90 seconds. The SDK requests at most 256 output tokens, a 20-second abort deadline and zero automatic retries; the upstream may not honor cancellation or caps, so this is not a currency-denominated spending cap. Set provider-side billing limits separately. Only a fixed diagnostic category is logged, never raw provider response, prompt or key. Quota rows store only random reservation ID, account ID and timestamps; rows older than the previous UTC day are cleaned on subsequent admission once their lease expires.

### Database

The repository currently has two migration sets. Apply **both**, in this order:

1. `supabase/migrations/*.sql` in filename (timestamp) order — core tables, RLS policies, storage policies, voting, and project events.
2. `drizzle/migrations/*.sql` in numeric order — SEO columns, the `public_profiles` view, leaderboard views, and embed nonce columns/indexes.

For a disposable local instance, review the local Supabase configuration, start it with `supabase start`, inspect `supabase status`, and apply Supabase migrations with `supabase migration up --local`. The CLI tracks migration versions; do not use a remote push or reset as a verification step.

For the follow-up Drizzle migrations, first verify that the privately supplied `DATABASE_URL` points to your intended **fresh/isolated local** database and that the Supabase migration set has successfully applied:

```bash
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c 'select current_database(), current_user, inet_server_addr();'
npx drizzle-kit migrate --config=drizzle.config.ts
```

Drizzle records migrations in its journal instead of blindly replaying SQL files. **Existing installations that previously ran raw SQL files may not have a Drizzle journal.** Do not rerun them or invent a baseline; inspect the schema and recorded migrations, back up the intended database and reconcile the existing migration history with the operator before applying pending changes. Stop on any migration error. No production migration is implied by this setup.

The reserved-username migration rejects new assignments and changed names that conflict with fixed routes. Existing colliding users are not renamed or blocked from editing unrelated fields; the dashboard offers an explicit rename. Before a separately approved rollout, an authorized operator can privately inventory colliding rows using the shared reserved list, contact affected owners and let them choose an available name. The reorder migration introduces authenticated owner-scoped RPCs that must be available before the new reorder UI is used. The SEO admission migration `20261226090000_seo_generation_budget.sql` adds a protected quota table and service-role-only admission/finalization RPCs; apply it before enabling the new SEO server function. Review and apply all missing approved Supabase migrations in order before publishing compatible code; these have not been applied to production by code-only verification. The owner deferred hosted rollout and closed [#12](https://github.com/askarthemasss/ltreee/issues/12) as not planned; preserve its evidence if this work is reopened.

Then:

- Create a **private** Storage bucket named `avatars`. Avatar and project-cover policies are defined in the first migration.
- Enable the **Google** provider under Supabase Auth if you want Google sign-in.
- Add your local and production origins to the Supabase Auth redirect allow-list.

### Run

```bash
npm run dev
```

The dev server listens on `http://localhost:8080`.

## Scripts

| Command             | Description                                        |
| ------------------- | -------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server                          |
| `npm run build`     | Production build (Nitro, Cloudflare module preset) |
| `npm run build:dev` | Development-mode build                             |
| `npm run preview`   | Preview the production build                       |
| `npm run lint`      | Run ESLint (including formatting checks)           |
| `npm run typecheck` | Run TypeScript type checks                         |
| `npm test`         | Run offline profile, reorder, route inventory tests |
| `npm run format`    | Format with Prettier                               |

## Project structure

```text
src/
  components/          UI primitives and feature components
  hooks/               TanStack Query hooks and session state
  integrations/
    supabase/          Browser/admin clients and auth middleware
  lib/                 Server functions, validation, domain helpers
  lib/mcp/             OAuth-secured MCP server and tool definitions
  routes/              File-based routes
  styles.css           Tailwind entry point and theme tokens
supabase/migrations/   Core schema and RLS
drizzle/migrations/    Follow-up schema changes
public/                Static assets
```

Server-only modules use the `.server.ts` suffix or are imported dynamically inside server functions, so secrets never reach the client bundle.

## Routes

| Route                                                                               | Description                                        |
| ----------------------------------------------------------------------------------- | -------------------------------------------------- |
| `/`                                                                                 | Landing page                                       |
| `/:username`                                                                        | Public profile (`?view=arena` opens the Arena tab) |
| `/leaderboard`                                                                      | Public project leaderboard                         |
| `/embed/:username`                                                                  | Embeddable links widget                            |
| `/auth`, `/reset-password`                                                          | Sign-in, sign-up, and password reset               |
| `/dashboard`, `/arena`, `/private`, `/embed`, `/analytics`                          | Authenticated workspace                            |
| `/link-in-bio`, `/linktree-alternative`, `/free-link-in-bio`, `/instagram-bio-link` | Marketing pages                                    |
| `/developers`, `/examples`                                                          | Arena and profile examples                         |
| `/sitemap.xml`                                                                      | Generated sitemap                                  |

## Security model

- Row-level security is enabled on all user tables.
- Anonymous reads are limited to published profiles, visible links/projects, and opt-in public contact details.
- Writes are owner-scoped through RLS, with bearer-token middleware on protected server functions.
- Authenticated profile, private-link, project, session and analytics cache entries are keyed by owner. Sign-out and account changes evict private cache entries, and the dashboard waits for the client session and protected route owner to agree before rendering. This complements RLS; it does not change database policies.
- The service-role key is only used in server modules.
- Embed tracking uses HMAC-signed, short-lived tokens with replay protection.
- Avatar and cover origin proxies check that files belong to a published profile; cached copies may outlive an unpublish operation until cache expiration.
- Private and authenticated pages send `noindex`.

## Deployment

`npm run build` produces a Nitro server bundle in `.output/` targeting Cloudflare Workers by default for local builds, but this is only a build preset. The existing Vercel Git integration selects the Nitro Vercel preset automatically; its production build log confirms Node 24 and web entry format. No hosting migration or account setting change is needed.

On 2026-12-26 the signed-in Lovable Domains panel confirmed `ltreee.app` as the active primary domain, with `www.ltreee.app` and `ltreee.lovable.app` associated. A read-only GET of `/leaderboard` and the `www` root succeeded; the editor has unpublished GitHub changes, so this does not verify that the live site serves current main. Keep the existing Lovable deployment; do not switch hosting.

The existing secondary [Vercel alias](https://link-orbit-hub.vercel.app) pointed to READY deployment of main `5dc7776ab59c0f7ee3c64a19eb73b63500f5bb58`, but public GETs returned HTTP 500. Scoped runtime logs confirmed `createCsrfMiddleware is not a function`. Nitro's server chunk split introduced a cyclic initialization dependency in TanStack Start; the build now bundles the server in one file while preserving CSRF middleware and client asset splitting.

Validate the actual existing host's artifact without any real credentials or deployment:

```bash
NITRO_PRESET=vercel npm run build
node tests/seo-dev-entrypoint.mjs --built-vercel
```

The fixture invokes the generated Vercel web handler under Node 24, checks root/developers/leaderboard 200, a synthetic missing profile 404, invalid public analytics 400, cross-site/missing-origin CSRF 403, and actual SEO server-function auth/quota/failure/success/finalization using intercepted synthetic Supabase and provider responses. No live network calls are allowed. The runtime fix merged in [PR #24](https://github.com/askarthemasss/ltreee/pull/24), with [main CI passing](https://github.com/askarthemasss/ltreee/actions/runs/51939651085); the Vercel automatic deployment is free-quota rate-limited, so the repaired runtime is not verified live there.

Read-only preflight of the intended Lovable Cloud database confirmed baseline schema compatibility, existing Drizzle artifacts/journal, zero reserved-username collisions, and backup/restore availability. The Supabase journal contains 17 prior versions ending `20260914011724`; all three reviewed pending timestamped migrations and their objects remain absent. Lovable's supported migration runner copies existing SQL into a **new Drizzle migration** rather than preserving the original Supabase version in its migration journal. Do not use untracked DDL, fabricate journal records, or create duplicate migrations. [Release gate #12](https://github.com/askarthemasss/ltreee/issues/12) was closed as **not planned/deferred** at the owner's request, not as successful hosted rollout. If rollout is requested again, first obtain a supported tracked application of those exact reviewed files, then publish to the existing Lovable host and safely validate. No hosted migration or publish was performed.

## Before opening a pull request

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The [Verify LTReee (no deployment)](.github/workflows/ci.yml) workflow runs on pull requests and pushes to `main`. The `application` job runs locked install, typecheck, lint, offline tests, actual SEO server-function request through a temporary loopback Vite server with synthetic auth/RPC/provider responses, and default build, then switches to Node 24.24.0 for a Vercel-preset build and direct built-handler runtime smoke with synthetic fixtures; the `migrations` job exercises migrations against an empty, disposable PostgreSQL 16 service using synthetic identities and RLS policies: legacy reserved-name preservation and explicit rename, reserved insert/update rejection, atomic rollback, owner and anonymous isolation, invalid/stale ordering, and link/project reorder success, plus SEO quota privileges, daily limits, expiry and concurrent reservations in separate PostgreSQL sessions. These fixtures do not use live Supabase or apply migrations to any deployed database.

Before a separately approved deployment, verify sign-in, reserved username rejection, explicit rename for an affected test profile, link/project ordering and retry after a simulated failure, published/unpublished pages and outage retry, privacy toggles, share metadata, and media-cache behavior in the isolated instance. Do not use paid AI calls for routine smoke tests.

## Engineering contribution and review

See [AGENTS.md](AGENTS.md) for repository instructions, [SECURITY.md](SECURITY.md) for private reporting, and the pull request/issue templates for evidence and acceptance criteria. Use the existing locked package manager and CI commands above. Small incremental commits, normal merge, exact-head green CI and an actual GitHub Codex review are the delivery gate; resolve actionable findings and re-review after further changes. Verify main CI separately. Automated dependency PRs are deliberately bounded and are reviewed like any other PR, never auto-merged. The no-deployment workflows do not authorize provider calls, production database changes or release/sync.

Routine Dependabot proposals are individual minor/patch updates. TanStack Start/Router/plugin minor and patch proposals failed typechecking (including loss of the server route type contract), so routine @tanstack/* version updates at all semver levels are deferred pending a coordinated, manually tested compatibility PR. Other majors (including ESLint and Actions) also need manual review. Weekly proposal limits stay at two package PRs and one Actions PR. The restrictions target ordinary version updates; security updates are handled through the repository's security update settings and still require compatibility checks. Never bypass a failed install, typecheck or build to merge a dependency update.


### Public analytics and leaderboard reliability

Anonymous project, leaderboard, and embed tracking shares a best-effort in-memory
admission budget of 300 event units per minute and eight concurrent requests per
server process (a project batch consumes one unit per distinct requested
project). Request bodies are capped at 16 KiB. Project and leaderboard clients
send a random event ID for short-lived replay suppression; these are not
authentication tokens. Existing signed embed nonce constraints reject persisted
duplicate events. Only confirmed inserts return 200, expected replays return
204, and throttled/unavailable tracking returns 429/503 with Retry-After.
Analytics is intentionally non-blocking for visitors; no IP addresses are used
for admission. These protections are not a durable or multi-replica quota.

The public leaderboard reads published, visible, opted-in projects in stable
ID pages before returning the globally ranked top 200, retaining only a bounded
top list in memory. A failed page is an error rather than an empty leaderboard;
rankings across concurrent changes are best effort, not a database snapshot.
