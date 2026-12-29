import assert from "node:assert/strict";
import test from "node:test";
import {
  issueArenaEventToken,
  verifyArenaEventToken,
} from "../src/lib/arena-event-token.server.ts";
import { verifyEmbedToken } from "../src/lib/embed-token.server.ts";

test("Arena tokens are fresh, tamper-evident and separate from embed tokens", () => {
  const previous = process.env["EMBED_TRACK_SECRET"];
  process.env["EMBED_TRACK_SECRET"] = "fixture-only-arena-signing-secret";
  try {
    const token = issueArenaEventToken("profile-fixture");
    const nonce = token.split(".")[2]!;
    assert.deepEqual(verifyArenaEventToken(token), {
      profileId: "profile-fixture",
      nonce,
    });
    const replacement = token.endsWith("x") ? "y" : "x";
    assert.equal(verifyArenaEventToken(token.slice(0, -1) + replacement), null);
    assert.equal(verifyEmbedToken(token), null);
    assert.equal(verifyArenaEventToken("not-a-token"), null);
  } finally {
    if (previous === undefined) delete process.env["EMBED_TRACK_SECRET"];
    else process.env["EMBED_TRACK_SECRET"] = previous;
  }
});
