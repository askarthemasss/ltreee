import { defineTool } from "../define-tool";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { detectPlatform } from "@/lib/platforms";
import { normalizeUrl } from "@/lib/validation";
import { currentProfile, errorResult, jsonResult, notAuthed, toLinkJson } from "./shared";

export default defineTool({
  name: "update_link",
  title: "Update a link",
  description:
    "Change the title, URL, public visibility, private state or position of one of the signed-in user's links.",
  inputSchema: {
    id: z.string().uuid().describe("Link id from list_links."),
    title: z.string().trim().min(1).max(60).optional(),
    url: z.string().trim().min(1).max(2048).optional().describe("New http(s) destination URL."),
    is_active: z.boolean().optional().describe("Whether the link is visible on the public page."),
    is_private: z.boolean().optional().describe("Whether only the owner can see the link."),
    display_order: z.number().int().min(0).optional(),
  },
  examples: [{ id: "00000000-0000-4000-8000-000000000000", title: "Blog", is_active: true }],
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: async ({ id, url, ...rest }, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    const patch: Database["public"]["Tables"]["links"]["Update"] = {};
    if (rest.title !== undefined) patch.title = rest.title;
    if (rest.is_active !== undefined) patch.is_active = rest.is_active;
    if (rest.is_private !== undefined) patch.is_private = rest.is_private;
    if (rest.display_order !== undefined) patch.display_order = rest.display_order;
    if (url !== undefined) {
      const normalized = normalizeUrl(url);
      if (!normalized) return errorResult("Enter a valid http:// or https:// URL.");
      patch.url = normalized;
      patch.platform = detectPlatform(normalized);
    }
    if (Object.keys(patch).length === 0) {
      return errorResult("Provide at least one field to update.");
    }
    const { data, error } = await supabase
      .from("links")
      .update(patch)
      .eq("id", id)
      .eq("profile_id", profile.id)
      .select()
      .maybeSingle();
    if (error) return errorResult(error.message);
    if (!data) return errorResult("No link with that id on your page.");
    return jsonResult({ link: toLinkJson(data) });
  },
});
