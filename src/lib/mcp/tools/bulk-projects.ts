import { z } from "zod";
import { defineTool } from "../define-tool";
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

const projectInput = z.object({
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
  on_leaderboard: z.boolean().optional().describe("Opt into the public LTReee leaderboard."),
});

export const createArenaProjects = defineTool({
  name: "create_arena_projects",
  title: "Add many Arena projects at once",
  description:
    "Add up to 20 projects to the signed-in user's Developer Arena in one call, in the given " +
    "order. Use this instead of repeated create_project calls when importing a portfolio. " +
    "All URLs are validated first; if any is invalid, nothing is added.",
  inputSchema: {
    projects: z.array(projectInput).min(1).max(20).describe("Projects to add, in display order."),
  },
  examples: [
    {
      projects: [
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
    },
  ],
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  handler: async ({ projects }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const rows: {
      title: string;
      description: string;
      demo_url: string | null;
      repo_url: string | null;
      tags: string[];
      is_visible: boolean;
      on_leaderboard: boolean;
    }[] = [];
    for (const project of projects) {
      const demoUrl = project.demo_url ? normalizeUrl(project.demo_url) : null;
      if (project.demo_url && !demoUrl) {
        return errorResult(`"${project.title}" has an invalid demo URL. Nothing was added.`);
      }
      const repoUrl = project.repo_url ? normalizeUrl(project.repo_url) : null;
      if (project.repo_url && !repoUrl) {
        return errorResult(`"${project.title}" has an invalid code URL. Nothing was added.`);
      }
      rows.push({
        title: project.title,
        description: project.description ?? "",
        demo_url: demoUrl,
        repo_url: repoUrl,
        tags: project.tags ?? [],
        is_visible: project.is_visible ?? true,
        on_leaderboard: project.on_leaderboard ?? false,
      });
    }
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const { count, error: countError } = await supabase
      .from("projects")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profile.id);
    if (countError) return errorResult(countError.message);
    const start = count ?? 0;
    const { data, error } = await supabase
      .from("projects")
      .insert(
        rows.map((row, index) => ({
          ...row,
          profile_id: profile.id,
          display_order: start + index,
        })),
      )
      .select();
    if (error) return errorResult(error.message);
    const created = (data ?? []).sort((a, b) => a.display_order - b.display_order);
    return jsonResult({ projects: created.map(toProjectJson) });
  },
});

export const reorderArenaProjects = defineTool({
  name: "reorder_arena_projects",
  title: "Reorder my Arena projects",
  description:
    "Set the display order of the signed-in user's Developer Arena projects. Pass every " +
    "project id from list_projects in the desired order; the first id is shown first.",
  inputSchema: {
    ids: z
      .array(z.string().uuid())
      .min(1)
      .max(200)
      .describe("All project ids from list_projects, in the desired display order."),
  },
  examples: [
    { ids: ["00000000-0000-4000-8000-000000000000", "11111111-1111-4111-8111-111111111111"] },
  ],
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: async ({ ids }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    if (new Set(ids).size !== ids.length) return errorResult("ids must not contain duplicates.");
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const { data: existing, error: listError } = await supabase
      .from("projects")
      .select("id")
      .eq("profile_id", profile.id);
    if (listError) return errorResult(listError.message);
    const owned = new Set((existing ?? []).map((project) => project.id));
    if (ids.length !== owned.size || ids.some((id) => !owned.has(id))) {
      return errorResult(
        "Pass every project id from list_projects exactly once, in the desired order.",
      );
    }
    for (const [index, id] of ids.entries()) {
      const { error } = await supabase
        .from("projects")
        .update({ display_order: index })
        .eq("id", id)
        .eq("profile_id", profile.id);
      if (error) return errorResult(error.message);
    }
    return jsonResult({ reordered: ids.length, ids });
  },
});
