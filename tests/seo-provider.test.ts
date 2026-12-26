import { test } from "node:test";
import assert from "node:assert/strict";
import { generateTextWithAI } from "../src/lib/ai.server.ts";

test("actual AI SDK request uses bounded output, abort signal and no automatic retry", async () => {
  const prior = {
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    OPENAI_MODEL: process.env.OPENAI_MODEL,
  };
  const original = globalThis.fetch;
  process.env.OPENAI_API_KEY = "fixture-only";
  process.env.OPENAI_BASE_URL = "https://example.invalid/v1";
  process.env.OPENAI_MODEL = "gpt-4o-mini";
  let calls = 0;
  let seenUrl = "";
  let seenBody: Record<string, unknown> = {};
  let seenSignal = false;
  globalThis.fetch = async (input, init) => {
    calls++;
    seenUrl = input instanceof Request ? input.url : String(input);
    seenBody = JSON.parse(
      input instanceof Request ? await input.clone().text() : String(init?.body),
    );
    seenSignal = Boolean(init?.signal ?? (input instanceof Request ? input.signal : undefined));
    // Upstream failure must not retry. Synthetic response contains no real provider data.
    return new Response(
      JSON.stringify({ error: { message: "synthetic fixture", type: "server_error" } }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    );
  };
  try {
    await assert.rejects(generateTextWithAI({ system: "fixture", prompt: "fixture" }));
    assert.equal(calls, 1);
    assert.match(seenUrl, /^https:\/\/example\.invalid\/v1\/chat\/completions$/);
    assert.equal(seenBody.max_completion_tokens ?? seenBody.max_tokens, 256);
    assert.equal(seenSignal, true);
  } finally {
    globalThis.fetch = original;
    for (const [key, value] of Object.entries(prior)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
