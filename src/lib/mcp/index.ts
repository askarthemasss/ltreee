/**
 * LTReee MCP server registry. Independent implementation: the route at
 * src/routes/mcp.ts serves these tools over Streamable HTTP JSON-RPC
 * (./protocol.ts) with Supabase Auth OAuth bearer verification (./auth.ts).
 */
import { aliasTool } from "./define-tool";
import { verifyOAuthToken } from "./auth";
import { handleMcpRequest, protectedResourceMetadata } from "./protocol";
import type { McpTool } from "./types";
import getProfile from "./tools/get-profile";
import updateProfile from "./tools/update-profile";
import listLinks from "./tools/list-links";
import createLink from "./tools/create-link";
import updateLink from "./tools/update-link";
import deleteLink from "./tools/delete-link";
import { createLinks, reorderLinks } from "./tools/bulk-links";
import listProjects from "./tools/list-projects";
import createProject from "./tools/create-project";
import updateProject from "./tools/update-project";
import deleteProject from "./tools/delete-project";
import { createArenaProjects, reorderArenaProjects } from "./tools/bulk-projects";
import getLeaderboard from "./tools/get-leaderboard";
import voteProject from "./tools/vote-project";
import generateEmbedCode from "./tools/generate-embed-code";

// Vite inlines the stable public project ref. Never use the runtime proxy URL
// as the OAuth issuer: RFC 8414 issuer matching requires the direct URL.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";
export const OAUTH_ISSUER = `https://${projectRef}.supabase.co/auth/v1`;

export const MCP_INSTRUCTIONS =
  "Tools for LTReee creators, acting as the signed-in user. " +
  "Links: list_links to see ids, create_link / create_links to add, update_link to modify, " +
  "reorder_links to reorder, delete_link to remove. " +
  "Developer Arena projects: list_projects (alias list_arena_projects) to see ids, " +
  "create_project / create_arena_projects to add, update_project to modify, " +
  "reorder_arena_projects to reorder, delete_project to remove. " +
  "Always list first to obtain ids before updating or deleting. " +
  "Also: get_profile / update_profile, get_leaderboard, vote_project and generate_embed_code.";

export const mcpTools: McpTool[] = [
  getProfile,
  updateProfile,
  // Links — add / modify / delete / reorder
  listLinks,
  createLink,
  aliasTool(createLink, "add_link", "Add a link"),
  createLinks,
  updateLink,
  reorderLinks,
  deleteLink,
  // Developer Arena projects — add / modify / delete / reorder
  listProjects,
  aliasTool(listProjects, "list_arena_projects", "List my Arena projects"),
  createProject,
  aliasTool(createProject, "add_arena_project", "Add an Arena project"),
  createArenaProjects,
  updateProject,
  aliasTool(updateProject, "update_arena_project", "Update an Arena project"),
  reorderArenaProjects,
  deleteProject,
  aliasTool(deleteProject, "delete_arena_project", "Delete an Arena project"),
  // Leaderboard + embeds
  getLeaderboard,
  voteProject,
  generateEmbedCode,
];

/** Origin of the incoming request, honouring the platform's forwarded headers. */
export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

export async function handleMcpRoute(request: Request): Promise<Response> {
  const origin = requestOrigin(request);
  // DNS-rebinding protection: browser calls must come from LTReee itself.
  // Server-side MCP clients send no Origin header and are unaffected.
  const originHeader = request.headers.get("origin");
  if (originHeader && originHeader !== origin) {
    return new Response(JSON.stringify({ error: "forbidden origin" }), {
      status: 403,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
  return handleMcpRequest(request, {
    name: "ltreee",
    title: "LTReee",
    version: "2.0.0",
    instructions: MCP_INSTRUCTIONS,
    tools: mcpTools,
    resourceMetadataUrl: `${origin}/.well-known/oauth-protected-resource`,
    verifyToken: (token) => verifyOAuthToken(token, { issuer: OAUTH_ISSUER }),
  });
}

export function handleProtectedResourceMetadata(request: Request): Response {
  return new Response(
    JSON.stringify(protectedResourceMetadata(requestOrigin(request), OAUTH_ISSUER)),
    {
      headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" },
    },
  );
}
