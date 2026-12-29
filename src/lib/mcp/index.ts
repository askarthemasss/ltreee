import { auth, defineMcp } from "@lovable.dev/mcp-js";
import getProfile from "./tools/get-profile";
import updateProfile from "./tools/update-profile";
import listLinks from "./tools/list-links";
import createLink from "./tools/create-link";
import updateLink from "./tools/update-link";
import deleteLink from "./tools/delete-link";
import listProjects from "./tools/list-projects";
import createProject from "./tools/create-project";
import updateProject from "./tools/update-project";
import deleteProject from "./tools/delete-project";
import getLeaderboard from "./tools/get-leaderboard";
import voteProject from "./tools/vote-project";
import generateEmbedCode from "./tools/generate-embed-code";

// Vite inlines the stable public project ref. Never use the runtime proxy URL
// as the OAuth issuer: RFC 8414 issuer matching requires the direct URL.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "ltreee",
  title: "LTReee",
  version: "1.0.0",
  instructions:
    "Tools for LTReee creators. Read and edit the signed-in user's profile, links, Developer Arena projects and embed code; read the public leaderboard and vote on other creators' projects. Use list_links or list_projects to obtain ids before updating them.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
    requireOAuthClientClaim: true,
  }),
  tools: [
    getProfile,
    updateProfile,
    listLinks,
    createLink,
    updateLink,
    deleteLink,
    listProjects,
    createProject,
    updateProject,
    deleteProject,
    getLeaderboard,
    voteProject,
    generateEmbedCode,
  ],
});
