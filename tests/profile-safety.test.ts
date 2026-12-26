import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { RESERVED_USERNAMES, usernameError } from "../src/lib/validation.ts";
import { loadPublicProfile, type PublicProfile } from "../src/lib/public-profile-data.ts";
import { mergePublicLinkOrder, reorderRows, type ReorderArgs } from "../src/lib/reorder.ts";

test("all static first-level routes reserve valid username segments and SQL inventory matches", () => {
  const routes = readFileSync("src/routeTree.gen.ts", "utf8");
  for (const match of routes.matchAll(/path: '\/([a-z0-9_-]+)(?:\/[^']*)?'/g)) {
    const segment = match[1]!;
    if (segment.length >= 3)
      assert.equal(usernameError(segment), "That username is reserved", segment);
  }
  const sql = readFileSync(
    "supabase/migrations/20261226050000_reserve_static_usernames.sql",
    "utf8",
  );
  const inventory = sql.match(/NEW\.username IN \(([\s\S]*?)\)/)?.[1] ?? "";
  assert.deepEqual(
    [...inventory.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort(),
    [...RESERVED_USERNAMES].sort(),
  );
  assert.equal(usernameError("valid-fixture"), null);
});

const profile: Omit<PublicProfile, "links" | "projects"> = {
  id: "profile",
  user_id: "owner",
  username: "fixture",
  display_name: "Fixture",
  bio: "",
  avatar_url: null,
  location: null,
  website_url: null,
  email: null,
  phone: null,
  seo_title: null,
  seo_description: null,
};
const queries = {
  profile: async () => ({ data: profile, error: null }),
  links: async () => ({ data: [], error: null }),
  projects: async () => ({ data: [], error: null }),
};
test("successful missing profile returns null without querying children", async () => {
  assert.equal(
    await loadPublicProfile({
      ...queries,
      profile: async () => ({ data: null, error: null }),
      links: async () => {
        throw new Error("unexpected");
      },
    }),
    null,
  );
});
test("successfully empty published profile remains a valid profile", async () => {
  assert.deepEqual(await loadPublicProfile(queries), { ...profile, links: [], projects: [] });
});
test("failed or rejected profile, link and project queries never become empty or missing pages", async () => {
  for (const stage of ["profile", "links", "projects"] as const) {
    for (const failure of [
      async () => ({ data: null, error: new Error("private fixture message") }),
      async () => {
        throw new Error("private fixture message");
      },
    ])
      await assert.rejects(
        loadPublicProfile({ ...queries, [stage]: failure }),
        /^Error: Public profile temporarily unavailable/,
      );
  }
});
test("both reorder callers submit a complete desired order plus original deterministic order; errors reject", async () => {
  const ordered = [
    { id: "c", display_order: 1 },
    { id: "b", display_order: 0 },
    { id: "a", display_order: 0 },
  ];
  for (const table of ["links", "projects"]) {
    const calls: ReorderArgs[] = [];
    await reorderRows("profile", ordered, async (args) => {
      calls.push(args);
      return { error: null };
    });
    assert.deepEqual(
      calls,
      [
        {
          p_profile_id: "profile",
          p_expected_ids: ["a", "b", "c"],
          p_ordered_ids: ["c", "b", "a"],
        },
      ],
      table,
    );
    await assert.rejects(
      reorderRows("profile", ordered, async () => ({ error: { message: "fixture failure" } })),
      /Could not save order/,
    );
  }
  await assert.rejects(
    reorderRows(undefined, ordered, async () => ({ error: null })),
    /Profile required/,
  );
});

test("public reorder includes hidden private rows without changing their slots", async () => {
  const a = { id: "a", display_order: 0, is_private: false };
  const hidden = { id: "private", display_order: 1, is_private: true };
  const b = { id: "b", display_order: 2, is_private: false };
  const all = [a, hidden, b];
  const merged = mergePublicLinkOrder(all, [b, a]);
  assert.deepEqual(
    merged.map((row) => row.id),
    ["b", "private", "a"],
  );
  await reorderRows("profile", merged, async (args) => {
    assert.deepEqual(args.p_expected_ids, ["a", "private", "b"]);
    assert.deepEqual(args.p_ordered_ids, ["b", "private", "a"]);
    return { error: null };
  });
  assert.throws(() => mergePublicLinkOrder(all, [b, b]), /Order changed|order changed/);
});
