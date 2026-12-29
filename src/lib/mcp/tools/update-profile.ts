import { defineTool } from "../define-tool";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { normalizeUrl } from "@/lib/validation";
import { currentProfile, errorResult, jsonResult, notAuthed, toProfileJson } from "./shared";

export default defineTool({
  name: "update_profile",
  title: "Update my LTReee profile",
  description:
    "Update the signed-in user's display name, bio, location, website URL or published state. Only provided fields change.",
  inputSchema: {
    display_name: z.string().trim().min(1).max(60).optional().describe("Public display name."),
    bio: z.string().trim().max(280).optional().describe("Short bio shown under the name."),
    location: z
      .string()
      .trim()
      .max(80)
      .nullable()
      .optional()
      .describe("Location text, or null to clear."),
    website_url: z
      .string()
      .trim()
      .min(1)
      .max(2048)
      .nullable()
      .optional()
      .describe("Website URL (http/https), or null to clear."),
    is_published: z.boolean().optional().describe("Whether the public page is live."),
  },
  examples: [{ bio: "Building in public", is_published: true }],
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
    const patch: Database["public"]["Tables"]["profiles"]["Update"] = {};
    if (input.display_name !== undefined) patch.display_name = input.display_name;
    if (input.bio !== undefined) patch.bio = input.bio;
    if (input.location !== undefined) patch.location = input.location;
    if (input.website_url !== undefined) {
      if (input.website_url === null) {
        patch.website_url = null;
      } else {
        const normalized = normalizeUrl(input.website_url);
        if (!normalized) return errorResult("Website URL must be a valid http(s) address.");
        patch.website_url = normalized;
      }
    }
    if (input.is_published !== undefined) patch.is_published = input.is_published;
    if (Object.keys(patch).length === 0) {
      return errorResult("Provide at least one field to update.");
    }
    const { data, error } = await supabase
      .from("profiles")
      .update(patch)
      .eq("id", profile.id)
      .select()
      .single();
    if (error) return errorResult(error.message);
    return jsonResult({ profile: toProfileJson(data) });
  },
});
