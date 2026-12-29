import { defineTool } from "@lovable.dev/mcp-js";
import { rankLeaderboard, type LeaderboardRow } from "@/lib/leaderboard-data";
import { currentProfile, errorResult, jsonResult, notAuthed } from "./shared";

export default defineTool({
  name: "get_leaderboard",
  title: "Read the LTReee leaderboard",
  description:
    "Return the current ranked developer project showcase, with public creator names and vote totals.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase } = await currentProfile(ctx);
    try {
      const entries = await rankLeaderboard(async (after) => {
        let query = supabase
          .from("projects")
          .select(
            "id, title, description, demo_url, repo_url, cover_path, tags, created_at, profiles!inner(username, display_name, avatar_url, user_id), project_vote_totals(upvotes, downvotes, score)",
          )
          .eq("is_visible", true)
          .eq("on_leaderboard", true)
          .eq("profiles.is_published", true)
          .order("id", { ascending: true })
          .limit(200);
        if (after !== null) query = query.gt("id", after);
        const { data, error } = await query;
        return { data: data as unknown as LeaderboardRow[] | null, error };
      }, 100);
      return jsonResult({
        projects: entries.map((entry) => ({
          id: entry.id,
          title: entry.title,
          description: entry.description,
          demo_url: entry.demo_url,
          repo_url: entry.repo_url,
          tags: entry.tags,
          created_at: entry.created_at,
          username: entry.username,
          display_name: entry.display_name,
          upvotes: entry.upvotes,
          downvotes: entry.downvotes,
          score: entry.score,
        })),
      });
    } catch (error) {
      return errorResult(error instanceof Error ? error.message : "Leaderboard unavailable.");
    }
  },
});
