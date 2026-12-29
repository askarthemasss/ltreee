import { defineTool } from "@lovable.dev/mcp-js";
import { currentProfile, errorResult, jsonResult, notAuthed, toProjectJson } from "./shared";

export default defineTool({
  name: "list_projects",
  title: "List my Arena projects",
  description:
    "List the signed-in user's Developer Arena projects in display order, including leaderboard and visibility state.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return jsonResult({
        projects: [],
        hint: "No profile yet — claim a username in the LTReee dashboard.",
      });
    }
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("profile_id", profile.id)
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });
    if (error) return errorResult(error.message);
    return jsonResult({ projects: (data ?? []).map(toProjectJson) });
  },
});
