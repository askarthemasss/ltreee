import { defineTool } from "../define-tool";
import { z } from "zod";
import { normalizeUrl } from "@/lib/validation";
import { currentProfile, errorResult, jsonResult, notAuthed, toProjectJson } from "./shared";

const optionalUrl = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .nullable()
  .optional()
  .describe("An http(s) URL, or null for no link.");

export default defineTool({
  name: "create_project",
  title: "Add an Arena project",
  description:
    "Add a project to the signed-in user's Developer Arena, optionally making it visible and entering it in the LTReee leaderboard.",
  inputSchema: {
    title: z.string().trim().min(1).max(120).describe("Project title."),
    description: z.string().trim().max(600).optional().describe("What the project does."),
    demo_url: optionalUrl.describe("Live demo URL."),
    repo_url: optionalUrl.describe("Source-code URL."),
    tags: z
      .array(z.string().trim().min(1).max(40))
      .max(8)
      .optional()
      .describe("Up to eight technologies or topics."),
    is_visible: z.boolean().optional().describe("Show the project in the public Arena."),
    on_leaderboard: z
      .boolean()
      .optional()
      .describe("Opt the project into the public LTReee leaderboard."),
  },
  examples: [
    {
      title: "My App",
      description: "What it does",
      demo_url: "https://example.com",
      repo_url: "https://github.com/you/app",
      tags: ["TypeScript"],
      is_visible: true,
      on_leaderboard: true,
    },
  ],
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const demoUrl = input.demo_url ? normalizeUrl(input.demo_url) : null;
    if (input.demo_url && !demoUrl) return errorResult("Enter a valid http(s) demo URL.");
    const repoUrl = input.repo_url ? normalizeUrl(input.repo_url) : null;
    if (input.repo_url && !repoUrl) return errorResult("Enter a valid http(s) code URL.");
    const { count, error: countError } = await supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profile.id);
    if (countError) return errorResult(countError.message);
    const { data, error } = await supabase
      .from("projects")
      .insert({
        profile_id: profile.id,
        title: input.title,
        description: input.description ?? "",
        demo_url: demoUrl,
        repo_url: repoUrl,
        tags: input.tags ?? [],
        is_visible: input.is_visible ?? true,
        on_leaderboard: input.on_leaderboard ?? false,
        display_order: count ?? 0,
      })
      .select()
      .single();
    if (error) return errorResult(error.message);
    return jsonResult({ project: toProjectJson(data) });
  },
});
