import { defineTool } from "@lovable.dev/mcp-js";
import { currentProfile, jsonResult, notAuthed, toProfileJson } from "./shared";

export default defineTool({
  name: "get_profile",
  title: "Get my LTReee profile",
  description:
    "Return the signed-in user's LTReee profile, including username, display name, bio, website, SEO text and publish state.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { profile } = await currentProfile(ctx);
    if (!profile) {
      return jsonResult({
        profile: null,
        hint: "No profile yet — claim a username in the LTReee dashboard.",
      });
    }
    return jsonResult({ profile: toProfileJson(profile) });
  },
});
