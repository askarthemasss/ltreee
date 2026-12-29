import type { supabaseAdmin } from "../integrations/supabase/client.server.ts";
import { insertResult, retry } from "./analytics-guard.server.ts";
import type { ArenaEventToken } from "./arena-event-token.server.ts";

type Admin = typeof supabaseAdmin;
type EmbedToken = { profileId: string; nonce: string };
type Layout = "vertical" | "horizontal" | "grid" | "icons";
type Theme = "dark" | "light" | "transparent";

export async function recordProjectEvent(
  supabaseAdmin: Admin,
  verified: ArenaEventToken,
  kind: "view" | "demo_click" | "repo_click",
  projectIds: string[],
) {
  // Only count activity on published profiles.
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", verified.profileId)
    .eq("is_published", true)
    .maybeSingle();
  if (profileError) return retry(503);
  if (!profile) return new Response("Not found", { status: 404 });

  // Only count events for projects that really belong to this profile.
  const { data: projects, error: projectsError } = await supabaseAdmin
    .from("projects")
    .select("id, title")
    .eq("profile_id", profile.id)
    .eq("is_visible", true)
    .in("id", projectIds);
  if (projectsError) return retry(503);
  if (!projects || projects.length === 0) return new Response("Not found", { status: 404 });

  const { error } = await supabaseAdmin.from("project_events").insert(
    projects.map((p) => ({
      profile_id: profile.id,
      project_id: p.id,
      project_title: p.title,
      kind,
      nonce: verified.nonce,
    })),
  );
  return insertResult(error, "project_events_nonce_project_kind_key");
}

export async function recordEmbedView(
  supabaseAdmin: Admin,
  verified: EmbedToken,
  layout: Layout,
  theme: Theme,
) {
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", verified.profileId)
    .eq("is_published", true)
    .maybeSingle();
  if (profileError) return retry(503);
  if (!profile) return new Response("Not found", { status: 404 });

  // One view per token: the unique nonce index rejects replays.
  const { error } = await supabaseAdmin.from("embed_views" as never).insert({
    profile_id: profile.id,
    layout: layout,
    theme: theme,
    nonce: verified.nonce,
  } as never);
  return insertResult(error, "embed_views_nonce_key");
}

export async function recordEmbedClick(
  supabaseAdmin: Admin,
  verified: EmbedToken,
  linkId: string,
  layout: Layout,
  theme: Theme,
) {
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("id", verified.profileId)
    .eq("is_published", true)
    .maybeSingle();
  if (profileError) return retry(503);
  if (!profile) return new Response("Not found", { status: 404 });

  // Only count clicks for links that actually belong to this profile.
  const { data: link, error: linkError } = await supabaseAdmin
    .from("links")
    .select("id")
    .eq("id", linkId)
    .eq("profile_id", profile.id)
    .eq("is_private", false)
    .eq("is_active", true)
    .maybeSingle();
  if (linkError) return retry(503);
  if (!link) return new Response("Not found", { status: 404 });

  // One click per link per token: the unique (nonce, link_id) index rejects replays.
  const { error } = await supabaseAdmin.from("embed_clicks" as never).insert({
    profile_id: profile.id,
    link_id: linkId,
    layout,
    theme,
    nonce: verified.nonce,
  } as never);
  return insertResult(error, "embed_clicks_nonce_link_key");
}

export async function recordLeaderboardView(supabaseAdmin: Admin) {
  const { error } = await supabaseAdmin.from("leaderboard_views" as never).insert({} as never);
  return insertResult(error);
}
