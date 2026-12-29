import { defineTool } from "../define-tool";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { normalizeUrl } from "@/lib/validation";
import { currentProfile, errorResult, jsonResult, notAuthed, toProjectJson } from "./shared";

export default defineTool({
  name: "update_project",
  title: "Update an Arena project",
  description:
    "Update one of the signed-in user's Arena projects, including its links, tags, visibility, order or leaderboard opt-in.",
  inputSchema: {
    id: z.string().uuid().describe("Project id from list_projects."),
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(600).optional(),
    demo_url: z.string().trim().min(1).max(2048).nullable().optional(),
    repo_url: z.string().trim().min(1).max(2048).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(8).optional(),
    is_visible: z.boolean().optional(),
    on_leaderboard: z.boolean().optional(),
    display_order: z.number().int().min(0).optional(),
  },
  examples: [
    { id: "00000000-0000-4000-8000-000000000000", is_visible: true, on_leaderboard: true },
  ],
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const patch: Database["public"]["Tables"]["projects"]["Update"] = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.description !== undefined) patch.description = input.description;
    if (input.tags !== undefined) patch.tags = input.tags;
    if (input.is_visible !== undefined) patch.is_visible = input.is_visible;
    if (input.on_leaderboard !== undefined) patch.on_leaderboard = input.on_leaderboard;
    if (input.display_order !== undefined) patch.display_order = input.display_order;
    if (input.demo_url !== undefined) {
      if (input.demo_url === null) {
        patch.demo_url = null;
      } else {
        const normalized = normalizeUrl(input.demo_url);
        if (!normalized) return errorResult("Enter a valid http(s) demo URL.");
        patch.demo_url = normalized;
      }
    }
    if (input.repo_url !== undefined) {
      if (input.repo_url === null) {
        patch.repo_url = null;
      } else {
        const normalized = normalizeUrl(input.repo_url);
        if (!normalized) return errorResult("Enter a valid http(s) code URL.");
        patch.repo_url = normalized;
      }
    }
    if (Object.keys(patch).length === 0) {
      return errorResult("Provide at least one field to update.");
    }
    const { data, error } = await supabase
      .from("projects")
      .update(patch)
      .eq("id", input.id)
      .eq("profile_id", profile.id)
      .select()
      .maybeSingle();
    if (error) return errorResult(error.message);
    if (!data) return errorResult("No project with that id in your Arena.");
    return jsonResult({ project: toProjectJson(data) });
  },
});
