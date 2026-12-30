import { z } from "zod";
import { defineTool } from "../define-tool";
import { detectPlatform } from "@/lib/platforms";
import { normalizeUrl } from "@/lib/validation";
import { currentProfile, errorResult, jsonResult, notAuthed, toLinkJson } from "./shared";

const linkInput = z.object({
  title: z.string().trim().min(1).max(60).describe("Label shown on the button."),
  url: z.string().trim().min(1).max(2048).describe("Destination URL (http/https)."),
  is_private: z.boolean().optional().describe("Visible only to the signed-in owner."),
});

export const createLinks = defineTool({
  name: "create_links",
  title: "Add many links at once",
  description:
    "Add up to 50 links to the signed-in user's LTReee page in one call, in the given order. " +
    "Use this instead of repeated create_link calls when setting up or importing a page. " +
    "All URLs are validated first; if any is invalid, nothing is added.",
  inputSchema: {
    links: z.array(linkInput).min(1).max(50).describe("Links to add, in display order."),
  },
  examples: [
    {
      links: [
        { title: "GitHub", url: "https://github.com/you" },
        { title: "Blog", url: "https://example.com/blog" },
      ],
    },
  ],
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  handler: async ({ links }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const normalized: { title: string; url: string; is_private: boolean }[] = [];
    for (const link of links) {
      const url = normalizeUrl(link.url);
      if (!url) return errorResult(`"${link.title}" has an invalid URL. Nothing was added.`);
      normalized.push({ title: link.title, url, is_private: link.is_private ?? false });
    }
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const { count, error: countError } = await supabase
      .from("links")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profile.id);
    if (countError) return errorResult(countError.message);
    const start = count ?? 0;
    const { data, error } = await supabase
      .from("links")
      .insert(
        normalized.map((link, index) => ({
          profile_id: profile.id,
          title: link.title,
          url: link.url,
          platform: detectPlatform(link.url),
          display_order: start + index,
          is_private: link.is_private,
        })),
      )
      .select();
    if (error) return errorResult(error.message);
    const created = (data ?? []).sort((a, b) => a.display_order - b.display_order);
    return jsonResult({ links: created.map(toLinkJson) });
  },
});

export const reorderLinks = defineTool({
  name: "reorder_links",
  title: "Reorder my links",
  description:
    "Set the display order of the signed-in user's links. Pass every link id from list_links " +
    "in the desired order; the first id is shown first on the page.",
  inputSchema: {
    ids: z
      .array(z.string().uuid())
      .min(1)
      .max(200)
      .describe("All link ids from list_links, in the desired display order."),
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
      .from("links")
      .select("id")
      .eq("profile_id", profile.id);
    if (listError) return errorResult(listError.message);
    const owned = new Set((existing ?? []).map((link) => link.id));
    if (ids.length !== owned.size || ids.some((id) => !owned.has(id))) {
      return errorResult("Pass every link id from list_links exactly once, in the desired order.");
    }
    for (const [index, id] of ids.entries()) {
      const { error } = await supabase
        .from("links")
        .update({ display_order: index })
        .eq("id", id)
        .eq("profile_id", profile.id);
      if (error) return errorResult(error.message);
    }
    return jsonResult({ reordered: ids.length, ids });
  },
});
