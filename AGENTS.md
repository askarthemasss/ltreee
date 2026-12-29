# Project notes

- Public profile share metadata uses the published avatar and identity so previews stay synchronized without storing generated files.
- Vite must explicitly embed only the public Cloud URL and publishable/anonymous key through `publicBuildEnv`; server environment variables are not available in browsers, and private keys must remain server-only.
- MCP server is implemented in-repo in `src/lib/mcp/` (Streamable HTTP JSON-RPC at `src/routes/mcp.ts`, Supabase Auth OAuth/JWKS verification, caller-scoped clients so RLS applies); no third-party MCP framework or route generator.
- Browser-local WebMCP tools stay in the components that own their visible controls and use `runWebMCPTool` for telemetry.
- See `README.md` for setup, architecture, environment variables, and deployment.

## Engineering delivery gate

- Branch from current `main`; make small logical commits, push incrementally and preserve them with a normal merge, not squash. Keep fixes focused and link the issue if one exists.
- Test the actual entry point using synthetic fixtures; add a regression for behavioral changes, document limitations, and do not weaken existing checks.
- Request an actual GitHub Codex review on the latest exact PR head. Resolve actionable findings, then rerun CI and re-request review after further commits. Merge only on verified green exact-head checks and review; verify the main run separately after merge.
- Do not use live credentials, personal data, paid providers, production databases, manual deployments or destructive operations in routine checks. Release/rollout requires explicit approval independently from code merge.

## Commands and boundaries

Use Node 22.24.0 (`.node-version`) and npm with `package-lock.json`. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. The Verify LTReee workflow also exercises pending migrations in an isolated disposable PostgreSQL service via `tests/migrations.sql`; never target hosted Supabase with this fixture.

- Keep TanStack Start/React and Supabase ownership, RLS, public/private profile boundaries and route reservation safeguards. Never expose service-role or AI keys in browser variables.
- Use synthetic fixtures, not real profile data or paid SEO calls. Preserve existing schema history; do not apply migrations, rename existing users or deploy as part of a code-only PR. See README and release gate #12 for the pending hosted migration sequence.
