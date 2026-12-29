import assert from "node:assert/strict";
import test from "node:test";
import {
  createAnalyticsGuard,
  eventKey,
  readAnalyticsJson,
} from "../src/lib/analytics-guard.server.ts";
import {
  recordProjectEvent,
  recordLeaderboardView,
  recordEmbedView,
  recordEmbedClick,
} from "../src/lib/public-analytics-data.server.ts";

type Admin = Parameters<typeof recordProjectEvent>[0];
const token = { profileId: "p", nonce: "n" };
const error = { code: "XX000", message: "PRIVATE_FIXTURE" };
const rows: Record<string, Record<string, unknown>[]> = {
  profiles: [{ id: "p", username: "u", is_published: true }],
  projects: [{ id: "project", profile_id: "p", title: "Title", is_visible: true }],
  links: [{ id: "link", profile_id: "p", is_private: false, is_active: true }],
};
function fixture(
  opts: { fail?: string; error?: typeof error; link?: Partial<(typeof rows.links)[number]> } = {},
) {
  const writes: { table: string; data: unknown }[] = [];
  const client = {
    from(table: string) {
      let data = structuredClone(rows[table] ?? []);
      if (table === "links" && opts.link) data = data.map((r) => ({ ...r, ...opts.link }));
      const result = () =>
        opts.fail === table ? { data: null, error: opts.error ?? error } : { data, error: null };
      const query = {
        select() {
          return query;
        },
        eq(key: string, value: unknown) {
          data = data.filter((r) => r[key] === value);
          return query;
        },
        in(key: string, values: unknown[]) {
          data = data.filter((r) => values.includes(r[key]));
          return query;
        },
        async maybeSingle() {
          const res = result();
          return { ...res, data: res.data?.[0] ?? null };
        },
        then(resolve: (x: ReturnType<typeof result>) => unknown) {
          return Promise.resolve(result()).then(resolve);
        },
        async insert(payload: unknown) {
          writes.push({ table, data: payload });
          return { error: opts.fail === table ? (opts.error ?? error) : null };
        },
      };
      return query;
    },
  };
  return { client: client as unknown as Admin, writes };
}

test("all four actual write functions distinguish success and safe retryable failures", async () => {
  const cases = [
    ["project_events", (c: Admin) => recordProjectEvent(c, token, "view", ["project"])],
    ["leaderboard_views", recordLeaderboardView],
    ["embed_views", (c: Admin) => recordEmbedView(c, token, "vertical", "dark")],
    ["embed_clicks", (c: Admin) => recordEmbedClick(c, token, "link", "vertical", "dark")],
  ] as const;
  for (const [table, invoke] of cases) {
    const good = fixture();
    assert.equal((await invoke(good.client)).status, 200);
    assert.equal(good.writes[0]?.table, table);
    const bad = fixture({ fail: table });
    const response = await invoke(bad.client);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("retry-after"), "5");
    assert.doesNotMatch(await response.text(), /PRIVATE_FIXTURE/);
  }
});

test("known nonce index conflict is no-op; unknown uniqueness errors stay retryable", async () => {
  for (const [table, name, invoke] of [
    [
      "project_events",
      "project_events_nonce_project_kind_key",
      (c: Admin) => recordProjectEvent(c, token, "view", ["project"]),
    ],
    [
      "embed_views",
      "embed_views_nonce_key",
      (c: Admin) => recordEmbedView(c, token, "grid", "light"),
    ],
    [
      "embed_clicks",
      "embed_clicks_nonce_link_key",
      (c: Admin) => recordEmbedClick(c, token, "link", "grid", "light"),
    ],
  ] as const) {
    const replay = fixture({
      fail: table,
      error: { code: "23505", message: `duplicate key violates unique constraint "${name}"` },
    });
    assert.equal((await invoke(replay.client)).status, 204);
    const unknown = fixture({
      fail: table,
      error: { code: "23505", message: 'duplicate key violates unique constraint "other_key"' },
    });
    assert.equal((await invoke(unknown.client)).status, 503);
  }
});

test("inactive/private/wrong-owner links and lookup failures never insert", async () => {
  for (const link of [{ is_active: false }, { is_private: true }, { profile_id: "other" }]) {
    const f = fixture({ link });
    assert.equal((await recordEmbedClick(f.client, token, "link", "vertical", "dark")).status, 404);
    assert.equal(f.writes.length, 0);
  }
  for (const fail of ["profiles", "links"]) {
    const f = fixture({ fail });
    assert.equal((await recordEmbedClick(f.client, token, "link", "vertical", "dark")).status, 503);
    assert.equal(f.writes.length, 0);
  }
  const projects = fixture({ fail: "projects" });
  assert.equal((await recordProjectEvent(projects.client, token, "view", ["project"])).status, 503);
  assert.equal(projects.writes.length, 0);
});

test("admission bounds row cost/concurrency, retries failures and suppresses confirmed replay", async () => {
  let now = 0;
  const guard = createAnalyticsGuard({ limit: 3, concurrent: 1, windowMs: 100, now: () => now });
  let calls = 0;
  let release!: () => void;
  const pending = guard.run("event", 2, async () => {
    calls++;
    await new Promise<void>((r) => {
      release = r;
    });
    return new Response("ok");
  });
  assert.equal((await guard.run("event", 1, async () => new Response("unused"))).status, 429);
  assert.equal((await guard.run("other", 1, async () => new Response("unused"))).status, 429);
  release();
  assert.equal((await pending).status, 200);
  assert.equal(
    (
      await guard.run("event", 2, async () => {
        calls++;
        return new Response("unused");
      })
    ).status,
    204,
  );
  assert.equal(calls, 1);
  assert.equal((await guard.run("other", 2, async () => new Response("unused"))).status, 429);
  assert.equal(
    (
      await guard.run("failed", 1, async () => {
        throw new Error("private");
      })
    ).status,
    503,
  );
  now = 101;
  assert.equal((await guard.run("failed", 1, async () => new Response("ok"))).status, 200);
  assert.equal((await guard.run("event", 1, async () => new Response("ok"))).status, 200);
});

test("bounded JSON and optional anonymous UUID do not trust raw identifiers", async () => {
  const request = new Request("https://fixture.invalid", {
    method: "POST",
    body: '{"ok":true}',
    headers: { "x-ltreee-event-id": "36b8f84d-df4e-4d49-b662-bcde71a8764f" },
  });
  assert.deepEqual(await readAnalyticsJson(request), { ok: true });
  assert.match(eventKey(request, "view")!, /^view:/);
  assert.equal(
    eventKey(
      new Request("https://fixture.invalid", { headers: { "x-ltreee-event-id": "private-ip" } }),
      "view",
    ),
    undefined,
  );
  await assert.rejects(
    readAnalyticsJson(
      new Request("https://fixture.invalid", { method: "POST", body: "x".repeat(16_385) }),
    ),
    /Body too large/,
  );
});
