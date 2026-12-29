import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { createServer } from "vite";
import { runWithStartContext } from "@tanstack/start-storage-context";
import { serverFnFetcher } from "../node_modules/@tanstack/start-client-core/dist/esm/client-rpc/serverFnFetcher.js";

// Exercise the actual transformed TanStack serverFn through a loopback Vite dev server.
// Fixture-only outbound calls are intercepted; temporary loopback server closes in finally.
const userId = "00000000-0000-4000-8000-000000000011";
const spoofedId = "00000000-0000-4000-8000-000000000099";
const reservationId = "00000000-0000-4000-8000-000000000012";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = [
  encode({ alg: "HS256", typ: "JWT" }),
  encode({
    sub: userId,
    role: "authenticated",
    aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 3600,
  }),
  Buffer.from("fixture-signature").toString("base64url"),
].join(".");
const env = {
  SUPABASE_URL: "https://supabase.example.invalid",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_fixture",
  OPENAI_BASE_URL: "https://ai.example.invalid/v1",
  OPENAI_API_KEY: "fixture-only",
  OPENAI_MODEL: "gpt-4o-mini",
  SEO_DAILY_USER_LIMIT: "5",
  SEO_DAILY_GLOBAL_LIMIT: "50",
  SEO_GLOBAL_CONCURRENCY: "2",
};
const prior = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]));
Object.assign(process.env, env);
const originalFetch = globalThis.fetch;
const originalError = console.error;
let authAllowed = false;
let mode = "busy";
let sitemapFixture = false;
const sitemapQueries = [];
const calls = [];
const unexpected = [];
const response = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const headers = new Headers(input instanceof Request ? input.headers : init?.headers);
  const body = input instanceof Request ? await input.clone().text() : init?.body;
  if (url.origin === env.SUPABASE_URL && url.pathname === "/rest/v1/public_profiles") {
    if (!sitemapFixture) return response([]); // Synthetic unknown public profile.
    assert.equal(headers.get("apikey"), env.SUPABASE_PUBLISHABLE_KEY);
    assert.equal(url.searchParams.get("is_published"), "eq.true");
    sitemapQueries.push("published_profiles");
    const profiles = [
      { id: "visible-project-profile", username: "fixture-published", is_published: true },
      { id: "hidden-project-profile", username: "fixture-no-visible-project", is_published: true },
      { id: "unpublished-profile", username: "fixture-unpublished", is_published: false },
    ].filter(({ is_published }) => is_published);
    return response(
      url.searchParams.get("select") === "username"
        ? profiles.map(({ username }) => ({ username }))
        : profiles.map(({ id, username }) => ({ id, username })),
    );
  }
  if (sitemapFixture && url.origin === env.SUPABASE_URL && url.pathname === "/rest/v1/projects") {
    assert.equal(headers.get("apikey"), env.SUPABASE_PUBLISHABLE_KEY);
    assert.equal(url.searchParams.get("is_visible"), "eq.true");
    sitemapQueries.push("visible_projects");
    const projects = [
      { profile_id: "visible-project-profile", is_visible: true },
      { profile_id: "hidden-project-profile", is_visible: false },
      { profile_id: "unpublished-profile", is_visible: true },
    ];
    return response(
      projects.filter(({ is_visible }) => is_visible).map(({ profile_id }) => ({ profile_id })),
    );
  }
  if (url.origin === env.SUPABASE_URL && url.pathname === "/auth/v1/user") {
    calls.push("auth");
    assert.equal(headers.get("authorization"), `Bearer ${jwt}`);
    return authAllowed
      ? response({
          id: userId,
          aud: "authenticated",
          role: "authenticated",
          app_metadata: {},
          user_metadata: {},
        })
      : response({ message: "fixture unauthorized" }, 401);
  }
  if (url.origin === env.SUPABASE_URL && url.pathname === "/rest/v1/rpc/reserve_seo_generation") {
    calls.push("reserve");
    assert.equal(headers.get("apikey"), env.SUPABASE_SERVICE_ROLE_KEY);
    assert.deepEqual(JSON.parse(body), {
      p_user_id: userId,
      p_user_limit: 5,
      p_global_limit: 50,
      p_global_concurrent: 2,
    });
    if (mode === "offline") return response({ message: "fixture database unavailable" }, 503);
    return response(
      mode === "busy" ? { status: "busy" } : { status: "reserved", id: reservationId },
    );
  }
  if (url.origin === env.SUPABASE_URL && url.pathname === "/rest/v1/rpc/finish_seo_generation") {
    calls.push("finish");
    assert.equal(headers.get("apikey"), env.SUPABASE_SERVICE_ROLE_KEY);
    assert.deepEqual(JSON.parse(body), { p_id: reservationId, p_user_id: userId });
    return response(true);
  }
  if (url.origin === "https://ai.example.invalid" && url.pathname === "/v1/chat/completions") {
    calls.push("provider");
    assert.equal(headers.get("authorization"), "Bearer fixture-only");
    const payload = JSON.parse(body);
    assert.equal(payload.max_completion_tokens ?? payload.max_tokens, 256);
    return response({
      id: "fixture",
      object: "chat.completion",
      created: 1,
      model: "gpt-4o-mini",
      choices: [
        {
          index: 0,
          message: {
            role: "assistant",
            content: '{"title":"Fixture","description":"Fixture description"}',
          },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
    });
  }
  unexpected.push(url.origin + url.pathname);
  throw new Error("Unexpected network call in isolated fixture");
};
async function exerciseSeo(origin, id, fetcher) {
  async function invoke(token) {
    const headers = new Headers({
      "content-type": "application/json",
      accept: "application/json",
      "x-tsr-serverFn": "true",
      origin: origin,
      "sec-fetch-site": "same-origin",
      connection: "close",
    });
    if (token) headers.set("authorization", `Bearer ${token}`);
    return runWithStartContext({ startOptions: { serializationAdapters: [] } }, () =>
      serverFnFetcher(
        `${origin}/_serverFn/${id}`,
        [
          {
            method: "POST",
            headers,
            signal: AbortSignal.timeout(60_000),
            data: {
              display_name: "Fixture",
              username: "fixture",
              bio: "",
              location: "",
              focus: "",
              link_titles: [],
              project_titles: [],
            },
            context: { userId: spoofedId },
          },
        ],
        fetcher,
      ),
    );
  }
  const missing = await invoke();
  assert.ok(missing.error || missing instanceof Error);
  assert.deepEqual(calls, []);
  const unauth = await invoke(jwt);
  assert.ok(unauth.error || unauth instanceof Error);
  assert.deepEqual(calls, ["auth"]);
  authAllowed = true;
  calls.length = 0;
  assert.deepEqual((await invoke(jwt)).result, {
    ok: false,
    error: "AI generation is busy. Please wait up to 90 seconds and try again.",
  });
  assert.deepEqual(calls, ["auth", "reserve"]);
  calls.length = 0;
  mode = "offline";
  assert.equal((await invoke(jwt)).result.ok, false);
  assert.deepEqual(calls, ["auth", "reserve"]);
  calls.length = 0;
  mode = "reserved";
  assert.deepEqual((await invoke(jwt)).result, {
    ok: true,
    suggestion: { title: "Fixture", description: "Fixture description" },
  });
  assert.deepEqual(calls, ["auth", "reserve", "provider", "finish"]);
  assert.deepEqual(unexpected, []);
  console.log(
    "SEO server entry point: auth, admission denial/failure, authenticated identity, provider and finalization passed.",
  );
}
try {
  if (process.argv.includes("--built-vercel")) {
    const entry = new URL("../.vercel/output/functions/__server.func/index.mjs", import.meta.url);
    // Nitro emits server-function metadata into split SSR chunks as well as the entry.
    // Resolve the unique named function from the complete built server, not a
    // hard-coded chunk name or just index.mjs.
    const root = fileURLToPath(new URL(".", entry));
    const ids = new Set();
    for (const path of await readdir(root, { recursive: true })) {
      if (!path.endsWith(".mjs")) continue;
      const bundle = await readFile(join(root, path), "utf8");
      for (const match of bundle.matchAll(
        /id:\s*"([a-f0-9]+)"\s*,\s*name:\s*"generateProfileSeo"/g,
      )) {
        ids.add(match[1]);
      }
    }
    assert.equal(ids.size, 1, "Expected one built SEO function ID");
    const [id] = ids;
    const { default: handler } = await import(entry.href);
    const origin = "https://ltreee-fixture.invalid";
    const fetcher = (input, init) =>
      handler.fetch(new Request(input, init), { waitUntil: () => {} });
    for (const pathname of ["/", "/developers", "/leaderboard"]) {
      const response = await fetcher(origin + pathname);
      assert.equal(response.status, 200, pathname);
      assert.match(response.headers.get("content-type") ?? "", /text\/html/);
      const html = await response.text();
      assert.match(html, /<!DOCTYPE html>/i);
      if (pathname === "/") {
        assert.match(html, /Developer Project Showcase/);
        assert.match(html, /apple-touch-icon\.png/);
        assert.match(html, /https:\/\/ltreee\.app\//);
      }
    }
    // Unauthenticated owner routes still serve a client-side shell. They must
    // never advertise an indexable document just because their SSR is disabled.
    for (const pathname of [
      "/dashboard",
      "/private",
      "/analytics",
      "/arena",
      "/embed",
      "/settings",
    ]) {
      const ownerPage = await fetcher(origin + pathname);
      assert.equal(ownerPage.status, 200, pathname);
      const html = await ownerPage.text();
      assert.match(html, /<meta[^>]+name="robots"[^>]+content="noindex, nofollow"/);
      assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+content="index,/);
    }
    sitemapFixture = true;
    try {
      const configuredSitemap = await fetcher(origin + "/sitemap.xml");
      assert.equal(configuredSitemap.status, 200);
      assert.equal(configuredSitemap.headers.get("x-sitemap-mode"), "profiles");
      const xml = await configuredSitemap.text();
      assert.match(xml, /<loc>https:\/\/ltreee\.app\/developers<\/loc>/);
      assert.match(xml, /<loc>https:\/\/ltreee\.app\/fixture-published<\/loc>/);
      assert.match(xml, /<loc>https:\/\/ltreee\.app\/fixture-published\?view=arena<\/loc>/);
      assert.match(xml, /<loc>https:\/\/ltreee\.app\/fixture-no-visible-project<\/loc>/);
      assert.doesNotMatch(xml, /fixture-no-visible-project\?view=arena|fixture-unpublished/);
      assert.deepEqual(sitemapQueries, [
        "published_profiles",
        "published_profiles",
        "visible_projects",
      ]);

      for (const keys of [
        ["SUPABASE_URL"],
        ["SUPABASE_PUBLISHABLE_KEY"],
        ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"],
      ]) {
        Object.assign(process.env, env);
        for (const key of keys) delete process.env[key];
        sitemapQueries.length = 0;
        const fallback = await fetcher(origin + "/sitemap.xml");
        assert.equal(fallback.status, 200);
        assert.match(fallback.headers.get("content-type"), /application\/xml/);
        assert.equal(fallback.headers.get("x-sitemap-mode"), "static");
        const xml = await fallback.text();
        assert.match(xml, /<loc>https:\/\/ltreee\.app\/developers<\/loc>/);
        assert.equal((xml.match(/<loc>/g) ?? []).length, 8);
        assert.doesNotMatch(xml, /\/(?:dashboard|private|settings|auth)<\/loc>|fixture-published/);
        assert.deepEqual(sitemapQueries, []);
        assert.deepEqual(unexpected, []);
      }
    } finally {
      sitemapFixture = false;
      Object.assign(process.env, env);
    }
    const missing = await fetcher(origin + "/fixture-unknown-user");
    assert.equal(missing.status, 404);
    await missing.body?.cancel();
    const invalid = await fetcher(origin + "/api/public/project-event", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    assert.equal(invalid.status, 400);
    await invalid.body?.cancel();
    for (const headers of [
      { "sec-fetch-site": "cross-site", origin: "https://evil.invalid" },
      { origin: "https://evil.invalid" },
      {},
    ]) {
      const cross = await fetcher(origin + "/_serverFn/" + id, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json", "x-tsr-serverFn": "true" },
        body: "{}",
      });
      assert.equal(cross.status, 403, "CSRF must reject before auth/provider calls");
      await cross.body?.cancel();
    }
    assert.deepEqual(calls, []);
    await exerciseSeo(origin, id, fetcher);
    console.log(
      "Actual built Vercel runtime: SSR, 404, public validation, CSRF and SEO admission passed.",
    );
  } else {
    const server = await createServer({
      // This fixture only needs the actual route transformation, not browser prebundling.
      // Explicitly stop the cold optimizer from blocking headless runners.
      plugins: [
        {
          name: "seo-fixture-no-dep-discovery",
          enforce: "post",
          configEnvironment(_name, config) {
            config.optimizeDeps = { ...config.optimizeDeps, noDiscovery: true, include: [] };
          },
        },
      ],
      server: { host: "127.0.0.1", port: 0, strictPort: true, watch: null },
      clearScreen: false,
    });
    try {
      console.log("SEO fixture: Vite configured");
      await server.listen();
      console.log("SEO fixture: loopback listener ready");
      const port = server.httpServer.address().port;
      const origin = `http://127.0.0.1:${port}`;
      const compiled = (
        await server.environments.client.transformRequest("/src/lib/seo-ai.functions.ts")
      ).code;
      const id = compiled.match(/createClientRpc\(\s*"([^"]+)"/)?.[1];
      assert.ok(id, "Dev SEO function ID missing");
      console.log("SEO fixture: actual serverFn client transform ready");
      await exerciseSeo(origin, id, originalFetch);
    } finally {
      server.httpServer?.closeAllConnections();
      await server.close();
    }
  }
} finally {
  globalThis.fetch = originalFetch;
  console.error = originalError;
  for (const [key, value] of Object.entries(prior)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}
