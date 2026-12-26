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

export type LeaderboardRow = {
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

function toEntries(rows: LeaderboardRow[]): LeaderboardEntry[] {
  const first = <T>(value: T | T[] | null): T | null =>
    Array.isArray(value) ? (value[0] ?? null) : value;

  return rows
    .map((r) => ({ r, p: first(r.profiles), t: first(r.project_vote_totals) }))
    .filter(
      (
        x,
      ): x is {
        r: LeaderboardRow;
        p: NonNullable<LeaderboardRow["profiles"]>;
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
    }));
}

function compare(a: LeaderboardEntry, b: LeaderboardEntry) {
  return (
    b.score - a.score ||
    b.upvotes - a.upvotes ||
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
    a.id.localeCompare(b.id)
  );
}

/** Page in stable UUID order before limiting ranked results. No vote snapshot
 * is promised across concurrent updates, but all eligible stable rows are visited.
 */
export async function rankLeaderboard(
  fetchPage: (after: string | null) => Promise<{ data: LeaderboardRow[] | null; error: unknown }>,
  limit = 200,
): Promise<LeaderboardEntry[]> {
  let after: string | null = null;
  let best: LeaderboardEntry[] = [];
  try {
    while (true) {
      const { data, error } = await fetchPage(after);
      if (error || !data) throw new Error("page unavailable");
      if (!data.length) return best;
      for (const r of data) {
        if (after !== null && r.id <= after) throw new Error("invalid page order");
        after = r.id;
      }
      best = [...best, ...toEntries(data)].sort(compare).slice(0, limit);
    }
  } catch {
    throw new Error("Leaderboard temporarily unavailable. Please try again.");
  }
}
