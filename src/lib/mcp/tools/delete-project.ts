import { defineTool } from "../define-tool";
import { z } from "zod";
import { currentProfile, errorResult, jsonResult, notAuthed, toProjectJson } from "./shared";

export default defineTool({
  name: "delete_project",
  title: "Delete an Arena project",
  description:
    "Permanently remove one of the signed-in user's projects from the Developer Arena and leaderboard.",
  inputSchema: { id: z.string().uuid().describe("Project id from list_projects.") },
  examples: [{ id: "00000000-0000-4000-8000-000000000000" }],
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: async ({ id }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const { data, error } = await supabase
      .from("projects")
      .delete()
      .eq("id", id)
      .eq("profile_id", profile.id)
      .select()
      .maybeSingle();
    if (error) return errorResult(error.message);
    if (!data) return errorResult("No project with that id in your Arena.");
    return jsonResult({ deleted: toProjectJson(data) });
  },
});
