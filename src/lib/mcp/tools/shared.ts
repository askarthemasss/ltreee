import type { JsonValueInput, ToolContext } from "@lovable.dev/mcp-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseForUser } from "../supabase";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type LinkRow = Database["public"]["Tables"]["links"]["Row"];
type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];

export const notAuthed = {
  content: [
    { type: "text" as const, text: "Not authenticated. Connect your LTReee account first." },
  ],
  isError: true,
};

export function errorResult(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

export function jsonResult(value: Record<string, JsonValueInput>) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
    structuredContent: value,
  };
}

export function toProfileJson(profile: ProfileRow) {
  return {
    id: profile.id,
    username: profile.username,
    display_name: profile.display_name,
    bio: profile.bio,
    location: profile.location,
    website_url: profile.website_url,
    avatar_url: profile.avatar_url,
    is_published: profile.is_published,
    seo_title: profile.seo_title,
    seo_description: profile.seo_description,
    show_email: profile.show_email,
    show_phone: profile.show_phone,
    created_at: profile.created_at,
    updated_at: profile.updated_at,
  };
}

export function toLinkJson(link: LinkRow) {
  return {
    id: link.id,
    title: link.title,
    url: link.url,
    platform: link.platform,
    is_active: link.is_active,
    is_private: link.is_private,
    display_order: link.display_order,
    created_at: link.created_at,
    updated_at: link.updated_at,
  };
}

export function toProjectJson(project: ProjectRow) {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    demo_url: project.demo_url,
    repo_url: project.repo_url,
    cover_path: project.cover_path,
    tags: project.tags,
    is_visible: project.is_visible,
    on_leaderboard: project.on_leaderboard,
    display_order: project.display_order,
    created_at: project.created_at,
    updated_at: project.updated_at,
  };
}

/** Resolves the signed-in user's profile row, or null when no username is claimed. */
export async function currentProfile(ctx: ToolContext) {
  const userId = ctx.getUserId();
  if (!userId) throw new Error("A verified LTReee user is required.");
  const supabase = supabaseForUser(ctx);
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { supabase, profile: data };
}
