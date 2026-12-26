import assert from "node:assert/strict";
import test from "node:test";
import { rankLeaderboard, type LeaderboardRow } from "../src/lib/leaderboard-data.ts";

const row = (n: number, score = 0, upvotes = 0): LeaderboardRow => ({
  id: String(n).padStart(4, "0"),
  title: "Project " + n,
  description: "",
  demo_url: null,
  repo_url: null,
  cover_path: null,
  tags: [],
  created_at: "2026-12-26T00:00:00Z",
  profiles: { username: "u", display_name: "", avatar_url: null, user_id: "owner" },
  project_vote_totals: { score, upvotes, downvotes: upvotes - score },
});
test("globally ranks 405 eligible rows before returning top 200, including late winners and ties", async () => {
  const rows = Array.from({ length: 405 }, (_, n) => row(n));
  rows[401] = row(401, 100, 101);
  rows[403] = row(403, 100, 102);
  rows[402] = row(402, 100, 102);
  rows[404] = { ...row(404), project_vote_totals: null };
  rows[1] = { ...row(1), project_vote_totals: null, created_at: "2026-12-27T00:00:00Z" };
  const cursors: (string | null)[] = [];
  const result = await rankLeaderboard(async (after) => {
    cursors.push(after);
    return { data: rows.filter((r) => after === null || r.id > after).slice(0, 200), error: null };
  });
  assert.equal(result.length, 200);
  assert.deepEqual(
    result.slice(0, 4).map((r) => r.id),
    ["0402", "0403", "0401", "0001"],
  );
  assert.equal(result[3]?.upvotes, 0);
  assert.deepEqual(cursors, [null, "0199", "0399", "0404"]);
});
test("empty leaderboard is distinct from failed and invalid pagination", async () => {
  assert.deepEqual(await rankLeaderboard(async () => ({ data: [], error: null })), []);
  await assert.rejects(
    rankLeaderboard(async () => ({ data: null, error: "SECRET" })),
    /Leaderboard temporarily unavailable/,
  );
  await assert.rejects(
    rankLeaderboard(async (after) =>
      after === null ? { data: [row(1)], error: null } : { data: null, error: "SECRET" },
    ),
    /Leaderboard temporarily unavailable/,
  );
  await assert.rejects(
    rankLeaderboard(async () => ({ data: [row(1)], error: null })),
    /Leaderboard temporarily unavailable/,
  );
});
