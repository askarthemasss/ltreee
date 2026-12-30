# LTReee MCP server

LTReee runs its own Model Context Protocol server so AI agents can manage a
creator's links and Developer Arena projects. It is implemented in this repo
(`src/lib/mcp/`) with no third-party MCP framework: a stateless Streamable
HTTP transport speaking JSON-RPC 2.0 at one independent route.

- **Endpoint:** `POST https://ltreee.app/mcp`
- **Discovery:** `GET https://ltreee.app/.well-known/oauth-protected-resource`
  (RFC 9728) points clients at the authorization server.
- **Auth:** OAuth 2.1 via Supabase Auth. Clients that support remote MCP
  servers with OAuth discover the flow from the 401 `WWW-Authenticate`
  header, send the user to sign in, and show the consent page at
  `https://ltreee.app/oauth/consent`. Tokens are JWTs verified against the
  Supabase Auth JWKS; the token is forwarded to Supabase so row-level
  security applies as the signed-in user. There is no anonymous or API-key
  mode.
- **Protocol:** MCP `2025-06-18`, `2025-03-26` and `2024-11-05`;
  `initialize`, `ping`, `tools/list`, `tools/call`. No sessions or SSE —
  every tool is a short request/response call (`GET /mcp` returns 405).

## Connect an agent

Add a remote MCP server with URL `https://ltreee.app/mcp` in any client that
supports OAuth-protected remote servers (for example Claude, ChatGPT
connectors, Cursor or VS Code), then sign in with the LTReee account and
approve the consent screen. The agent then acts as that user.

## Tools

Every tool publishes a JSON Schema with example arguments via `tools/list`.
List first to obtain ids before updating, reordering or deleting.

### Links

| Tool | What it does |
| --- | --- |
| `list_links` | List all links in display order |
| `create_link` (alias `add_link`) | Add one link; platform icon auto-detected |
| `create_links` | Add up to 50 links in one call, in order |
| `update_link` | Change title, URL, visibility, private state or position |
| `reorder_links` | Set display order from the full ordered id list |
| `delete_link` | Permanently remove one link |

### Developer Arena projects

| Tool | What it does |
| --- | --- |
| `list_projects` (alias `list_arena_projects`) | List Arena projects in display order |
| `create_project` (alias `add_arena_project`) | Add one Arena project |
| `create_arena_projects` | Add up to 20 Arena projects in one call, in order |
| `update_project` (alias `update_arena_project`) | Change title, description, URLs, tags, visibility, order, leaderboard opt-in |
| `reorder_arena_projects` | Set display order from the full ordered id list |
| `delete_project` (alias `delete_arena_project`) | Permanently remove one Arena project |

### Profile, leaderboard, embeds

`get_profile`, `update_profile`, `get_leaderboard`, `vote_project`,
`generate_embed_code`.

Example agent flow — set up a page in two calls:

```jsonc
// tools/call create_links
{ "links": [
  { "title": "GitHub", "url": "https://github.com/you" },
  { "title": "Blog", "url": "https://example.com/blog" }
]}
// tools/call create_arena_projects
{ "projects": [
  { "title": "My App", "demo_url": "https://example.com",
    "repo_url": "https://github.com/you/app", "tags": ["TypeScript"],
    "is_visible": true, "on_leaderboard": true }
]}
```

## Operator notes

- Supabase Auth OAuth server settings: consent URL
  `https://ltreee.app/oauth/consent` (the legacy `/.lovable/oauth/consent`
  path still serves the same page until the setting is switched).
- Server env: `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` (or the `VITE_`
  variants) for tool queries; `VITE_SUPABASE_PROJECT_ID` sets the OAuth
  issuer. No service-role key is used.
