import { test } from "node:test";
import assert from "node:assert/strict";
import {
  readSeoLimits,
  runSeoGeneration,
  type SeoAdmission,
} from "../src/lib/seo-admission.server.ts";

const userId = "00000000-0000-4000-8000-000000000011";
const id = "00000000-0000-4000-8000-000000000012";
const ctx = { userId, claims: { role: "authenticated" } };
const env = { OPENAI_API_KEY: "fixture-only" };
function mocks(admission: unknown = { status: "reserved", id } satisfies SeoAdmission) {
  const calls: string[] = [];
  const logs: string[] = [];
  return {
    calls,
    logs,
    reserve: async (uid: string) => {
      assert.equal(uid, userId);
      calls.push("reserve");
      return admission;
    },
    generate: async () => {
      calls.push("generate");
      return '{"title":"Fixture engineer","description":"Fixture work"}';
    },
    finish: async (rid: string, uid: string) => {
      assert.equal(rid, id);
      assert.equal(uid, userId);
      calls.push("finish");
    },
    log: (event: string) => {
      logs.push(event);
    },
  };
}
test("defaults and bounded strict configuration", () => {
  assert.deepEqual(readSeoLimits({}), { userLimit: 5, globalLimit: 50, globalConcurrent: 2 });
  for (const raw of ["0", "-1", "1000", "2.5", "1e1", " 2", "NaN"])
    assert.equal(readSeoLimits({ SEO_DAILY_USER_LIMIT: raw }), null);
  assert.equal(readSeoLimits({ SEO_GLOBAL_CONCURRENCY: "5" }), null);
  assert.equal(readSeoLimits({ SEO_DAILY_GLOBAL_LIMIT: "201" }), null);
});
test("authentication and malformed or missing configuration deny before reserve/provider", async () => {
  for (const [identity, config] of [
    [{ userId, claims: { role: "anon" } }, env],
    [{ userId, claims: { role: "authenticated", is_anonymous: true } }, env],
    [{ userId: "invalid", claims: { role: "authenticated" } }, env],
    [ctx, {}],
    [ctx, { ...env, SEO_DAILY_USER_LIMIT: "0" }],
  ] as const) {
    const m = mocks();
    const r = await runSeoGeneration(identity, "fixture", config, m);
    assert.equal(r.ok, false);
    assert.deepEqual(m.calls, []);
  }
});
test("admission denies busy/user/global/malformed before provider with retry messages", async () => {
  for (const status of ["busy", "user_limit", "global_limit", "reserved", "unknown"]) {
    const m = mocks({ status });
    const r = await runSeoGeneration(ctx, "fixture", env, m);
    assert.equal(r.ok, false);
    assert.deepEqual(m.calls, ["reserve"]);
    if (!r.ok && status.endsWith("limit")) assert.match(r.error, /midnight UTC/);
  }
  const m = mocks();
  m.reserve = async () => {
    throw new Error("secret marker");
  };
  assert.equal((await runSeoGeneration(ctx, "fixture", env, m)).ok, false);
  assert.deepEqual(m.logs, ["admission_unavailable"]);
  assert.deepEqual(m.calls, []);
});
test("successful provider follows reserve, settles lease, validates output", async () => {
  const m = mocks();
  const r = await runSeoGeneration(ctx, "fixture", env, m);
  assert.deepEqual(r, {
    ok: true,
    suggestion: { title: "Fixture engineer", description: "Fixture work" },
  });
  assert.deepEqual(m.calls, ["reserve", "generate", "finish"]);
  m.generate = async () => '{"title":123,"description":"fixture"}';
  assert.equal((await runSeoGeneration(ctx, "fixture", env, m)).ok, false);
  assert.deepEqual(m.logs, ["unexpected_output"]);
});
test("provider errors never expose raw data and retain lease; finalize failures don't leak", async () => {
  for (const code of [429, 402, 401, 403, 500, undefined]) {
    const m = mocks();
    m.generate = async () => {
      throw { statusCode: code, message: "SECRET_FIXTURE", responseBody: "PRIVATE_FIXTURE" };
    };
    const r = await runSeoGeneration(ctx, "fixture", env, m);
    assert.equal(r.ok, false);
    assert.doesNotMatch(JSON.stringify([r, m.logs]), /SECRET_FIXTURE|PRIVATE_FIXTURE/);
    assert.deepEqual(m.calls, ["reserve"]);
    assert.equal(m.logs.length, 1);
  }
  const m = mocks();
  m.finish = async () => {
    throw new Error("SECRET_FIXTURE");
  };
  assert.equal((await runSeoGeneration(ctx, "fixture", env, m)).ok, true);
  assert.deepEqual(m.logs, ["finalization_unavailable"]);
});
