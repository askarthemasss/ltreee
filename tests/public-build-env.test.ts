import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { transformWithEsbuild } from "vite";
import { publicBuildEnv } from "../src/lib/public-build-env.ts";

test("server public settings reach the exact browser client expressions", async () => {
  const define = publicBuildEnv({
    SUPABASE_URL: "https://fixture.invalid",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    SUPABASE_SERVICE_ROLE_KEY: "private-fixture-never-embed",
  });
  const { code } = await transformWithEsbuild(
    'const url = import.meta.env["VITE_SUPABASE_URL"]; const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];',
    "browser-fixture.ts",
    { define },
  );
  assert.match(code, /https:\/\/fixture.invalid/);
  assert.match(code, /sb_publishable_fixture/);
  assert.doesNotMatch(code, /import.meta.env|private-fixture/);
  assert.equal(Object.keys(define).length, 2);
});

test("explicit browser settings take precedence", () => {
  const define = publicBuildEnv({
    SUPABASE_URL: "https://server.invalid",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_server",
    VITE_SUPABASE_URL: "https://browser.invalid",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_browser",
  });
  assert.equal(define["import.meta.env.VITE_SUPABASE_URL"], '"https://browser.invalid"');
  assert.equal(define["import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY"], '"sb_publishable_browser"');
});

test("verified public defaults support config evaluation before hosted environment injection", () => {
  const defaults = { url: "https://fixture.invalid", key: "sb_publishable_fixture" };
  assert.equal(
    publicBuildEnv({}, defaults)["import.meta.env.VITE_SUPABASE_URL"],
    '"https://fixture.invalid"',
  );
  assert.equal(
    publicBuildEnv(
      {
        SUPABASE_URL: "https://override.invalid",
        SUPABASE_PUBLISHABLE_KEY: "sb_publishable_override",
      },
      defaults,
    )["import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY"],
    '"sb_publishable_override"',
  );
  assert.throws(
    () => publicBuildEnv({ SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture" }, defaults),
    /publishable or anonymous/,
  );
});

test("actual Vite entry loads in hosted-preview mode without connection environment variables", () => {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !key.startsWith("SUPABASE_") && !key.startsWith("VITE_SUPABASE_"),
    ),
  );
  const result = spawnSync(
    process.execPath,
    [
      "--experimental-strip-types",
      "--input-type=module",
      "-e",
      `
    import config from './vite.config.ts';
    import assert from 'node:assert/strict';
    const resolved = await config({ command: 'build', mode: 'development' });
    assert.ok(JSON.parse(resolved.define['import.meta.env.VITE_SUPABASE_URL']).startsWith('https://'));
    assert.ok(JSON.parse(resolved.define['import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY']).startsWith('sb_publishable_'));
    assert.equal(resolved.define['import.meta.env.SUPABASE_SERVICE_ROLE_KEY'], undefined);
  `,
    ],
    { env, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
});

test("missing settings and private keys fail the build instead of shipping a broken or unsafe client", () => {
  assert.throws(() => publicBuildEnv({}), /Missing public/);
  for (const key of [
    "sb_secret_fixture",
    `x.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.x`,
  ]) {
    assert.throws(
      () =>
        publicBuildEnv({ SUPABASE_URL: "https://fixture.invalid", SUPABASE_PUBLISHABLE_KEY: key }),
      /publishable or anonymous/,
    );
  }
});
