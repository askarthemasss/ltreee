import { defineTool } from "../define-tool";
import { z } from "zod";
import { embedHeight } from "@/lib/embed";
import { PUBLIC_SITE_ORIGIN } from "@/lib/site-url";
import { currentProfile, errorResult, jsonResult, notAuthed } from "./shared";

export default defineTool({
  name: "generate_embed_code",
  title: "Generate my links embed code",
  description:
    "Generate an LTReee iframe embed from the signed-in user's active public links and the supplied layout, theme, link order and size. No settings are saved.",
  inputSchema: {
    layout: z
      .enum(["vertical", "horizontal", "grid", "icons"])
      .optional()
      .describe("Widget layout; defaults to vertical."),
    theme: z
      .enum(["dark", "light", "transparent"])
      .optional()
      .describe("Widget theme; defaults to dark."),
    link_ids: z
      .array(z.string().uuid())
      .max(50)
      .optional()
      .describe("Optional active public link ids from list_links, in the desired embed order."),
    responsive: z
      .boolean()
      .optional()
      .describe("Use full width; defaults to true. Set false to use a fixed width."),
    width: z
      .number()
      .int()
      .positive()
      .max(10000)
      .optional()
      .describe("Fixed width in pixels when responsive is false; defaults to 400."),
    height: z
      .number()
      .int()
      .positive()
      .max(10000)
      .optional()
      .describe("Optional iframe height in pixels; otherwise calculated from the links."),
  },
  examples: [{ layout: "vertical", theme: "dark" }],
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return notAuthed;
    const { supabase, profile } = await currentProfile(ctx);
    if (!profile) {
      return errorResult("No profile yet — claim a username in the LTReee dashboard first.");
    }
    if (!profile.is_published) {
      return errorResult("Publish your page first — embeds only work on a published page.");
    }
    const { data, error } = await supabase
      .from("links")
      .select("*")
      .eq("profile_id", profile.id)
      .eq("is_active", true)
      .eq("is_private", false)
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });
    if (error) return errorResult(error.message);
    const allLinks = data ?? [];
    const byId = new Map(allLinks.map((link) => [link.id, link]));
    let selected = allLinks;
    if (input.link_ids !== undefined) {
      if (new Set(input.link_ids).size !== input.link_ids.length) {
        return errorResult("link_ids must not contain duplicates.");
      }
      if (input.link_ids.some((id) => !byId.has(id))) {
        return errorResult("Every link_id must be an active, public link on your page.");
      }
      selected = input.link_ids.map((id) => byId.get(id)!);
    }
    if (selected.length === 0) {
      return errorResult("Select at least one active public link for the embed.");
    }
    const layout = input.layout ?? "vertical";
    const theme = input.theme ?? "dark";
    const responsive = input.responsive ?? true;
    const finalWidth = responsive ? "100%" : String(input.width ?? 400);
    const finalHeight = input.height ?? embedHeight(layout, selected.length);
    const customized =
      selected.length !== allLinks.length ||
      selected.some((link, index) => link.id !== allLinks[index]?.id);
    const query = new URLSearchParams({ layout, theme });
    if (customized) query.set("links", selected.map((link) => link.id).join(","));
    const embedUrl = `${PUBLIC_SITE_ORIGIN}/embed/${profile.username}?${query.toString()}`;
    const snippet = `<iframe src="${embedUrl}" title="My links" width="${finalWidth}" height="${finalHeight}" style="border:0;overflow:hidden;max-width:100%" loading="lazy"></iframe>`;
    return jsonResult({
      embed: {
        url: embedUrl,
        html: snippet,
        layout,
        theme,
        responsive,
        width: finalWidth,
        height: finalHeight,
        link_ids: selected.map((link) => link.id),
      },
    });
  },
});
