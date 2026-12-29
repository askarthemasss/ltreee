import { defineTool } from "../define-tool";
import { z } from "zod";
import { currentProfile, errorResult, jsonResult, notAuthed } from "./shared";

export default defineTool({
  name: "vote_project",
  title: "Vote on a leaderboard project",
  description:
    "Upvote, downvote or remove the signed-in user's vote on another creator's leaderboard project. Use 1 to upvote, -1 to downvote and 0 to remove a vote.",
  inputSchema: {
    project_id: z.string().uuid().describe("Project id from get_leaderboard."),
    value: z
      .union([z.literal(-1), z.literal(0), z.literal(1)])
      .describe("1 for upvote, -1 for downvote, or 0 to remove the existing vote."),
  },
  examples: [{ project_id: "00000000-0000-4000-8000-000000000000", value: 1 }],
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: async ({ project_id, value }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("id, profile_id, profiles!inner(is_published)")
      .eq("id", project_id)
      .eq("is_visible", true)
      .eq("on_leaderboard", true)
      .eq("profiles.is_published", true)
      .maybeSingle();
    if (projectError) return errorResult(projectError.message);
    if (!project) return errorResult("That project is not available on the leaderboard.");
    if (value !== 0 && project.profile_id === profile.id) {
      return errorResult("You can't vote on your own project.");
    }
    if (value === 0) {
      const { error } = await supabase
        .from("project_votes")
        .delete()
        .eq("project_id", project_id)
        .eq("voter_id", ctx.getUserId()!);
      if (error) return errorResult(error.message);
      return jsonResult({ vote: { project_id, value: 0 } });
    }
    const { error } = await supabase.from("project_votes").upsert(
      {
        project_id,
        voter_id: ctx.getUserId()!,
        value,
      },
      { onConflict: "project_id,voter_id" },
    );
    if (error) return errorResult(error.message);
    return jsonResult({ vote: { project_id, value } });
  },
});
