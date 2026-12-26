import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

export type LeaderboardEntry = {
  id: string;
  title: string;
  description: string;
  demo_url: string | null;
  repo_url: string | null;
  cover_path: string | null;
  tags: string[];
  created_at: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  owner_user_id: string;
  upvotes: number;
  downvotes: number;
  score: number;
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

type Row = {
  id: string;
  title: string;
  description: string;
  demo_url: string | null;
  repo_url: string | null;
  cover_path: string | null;
  tags: string[];
  created_at: string;
  profiles: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    user_id: string;
  } | null;
  project_vote_totals:
    | { upvotes: number; downvotes: number; score: number }
    | { upvotes: number; downvotes: number; score: number }[]
    | null;
};

/** Public ranked list of projects opted into the LTReee leaderboard. */
export const getLeaderboard = createServerFn({ method: "GET" }).handler(
  async (): Promise<LeaderboardEntry[]> => {
    const supabase = publicClient();
    const { data, error } = await supabase
      .from("projects")
      .select(
        "id, title, description, demo_url, repo_url, cover_path, tags, created_at, profiles!inner(username, display_name, avatar_url, user_id), project_vote_totals(upvotes, downvotes, score)",
      )
      .eq("is_visible", true)
      .eq("on_leaderboard", true)
      .eq("profiles.is_published", true)
      .limit(200);

    if (error || !data) {
      if (error) console.error("[leaderboard]", error.message);
      return [];
    }

    const first = <T>(value: T | T[] | null): T | null =>
      Array.isArray(value) ? (value[0] ?? null) : value;

    const rows = data as unknown as Row[];
    return rows
      .map((r) => ({ r, p: first(r.profiles), t: first(r.project_vote_totals) }))
      .filter(
        (
          x,
        ): x is {
          r: Row;
          p: NonNullable<Row["profiles"]>;
          t: null | { upvotes: number; downvotes: number; score: number };
        } => Boolean(x.p),
      )
      .map(({ r, p, t }) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        demo_url: r.demo_url,
        repo_url: r.repo_url,
        cover_path: r.cover_path,
        tags: r.tags ?? [],
        created_at: r.created_at,
        username: p.username,
        display_name: p.display_name || p.username,
        avatar_url: p.avatar_url,
        owner_user_id: p.user_id,
        upvotes: t?.upvotes ?? 0,
        downvotes: t?.downvotes ?? 0,
        score: t?.score ?? 0,
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.upvotes - a.upvotes ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
  },
);

/** Total number of recorded leaderboard page visits. */
export const getLeaderboardViews = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ views: number }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count, error } = await supabaseAdmin
      .from("leaderboard_views" as never)
      .select("id", { count: "exact", head: true });
    if (error) return { views: 0 };
    return { views: count ?? 0 };
  },
);

/** The signed-in user's votes, keyed by project id. */
export const getMyVotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Record<string, number>> => {
    const { data } = await context.supabase
      .from("project_votes")
      .select("project_id, value")
      .eq("voter_id", context.userId);
    const map: Record<string, number> = {};
    for (const row of data ?? []) map[row.project_id] = row.value;
    return map;
  });

/** Cast, switch or remove a vote. `value` of 0 removes the existing vote. */
export const castVote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { projectId: string; value: -1 | 0 | 1 }) => {
    const projectId = String(data.projectId ?? "");
    if (!projectId) throw new Error("Missing project");
    const value = Number(data.value);
    if (![-1, 0, 1].includes(value)) throw new Error("Invalid vote");
    return { projectId, value: value as -1 | 0 | 1 };
  })
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    if (data.value === 0) {
      const { error } = await context.supabase
        .from("project_votes")
        .delete()
        .eq("project_id", data.projectId)
        .eq("voter_id", context.userId);
      if (error) throw new Error(error.message);
      return { ok: true };
    }

    const { error } = await context.supabase
      .from("project_votes")
      .upsert(
        { project_id: data.projectId, voter_id: context.userId, value: data.value },
        { onConflict: "project_id,voter_id" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
