import assert from "node:assert/strict";
import test from "node:test";
import { oauthReturnPath } from "../src/lib/oauth-return-path.ts";

test("preserves canonical same-origin paths, query strings and fragments", () => {
  assert.equal(
    oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc#review"),
    "/.lovable/oauth/consent?authorization_id=abc#review",
  );
});

test("rejects external, network-path and backslash destinations", () => {
  assert.equal(oauthReturnPath("https://outside.example/"), "/");
  assert.equal(oauthReturnPath("//outside.example/"), "/");
  assert.equal(oauthReturnPath("/\\outside.example/"), "/");
});

test("rejects control characters and non-string values", () => {
  assert.equal(oauthReturnPath("/auth\u0000/next"), "/");
  assert.equal(oauthReturnPath(null), "/");
});
