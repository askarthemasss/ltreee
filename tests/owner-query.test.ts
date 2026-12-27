import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import {
  isOwnerBoundary,
  ownerCanRender,
  ownerQueryKey,
  OWNER_QUERY_PREFIX,
} from "../src/lib/owner-query.ts";

test("a new owner cannot synchronously observe the previous profile, private links or stats", () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const profile = { id: "profile-a", user_id: "owner-a" };
  const links = [{ is_private: true, url: "fixture-only" }];
  const stats = { total: 123 };
  client.setQueryData(ownerQueryKey("owner-a", "profile"), profile);
  client.setQueryData(ownerQueryKey("owner-a", "links", profile.id), links);
  client.setQueryData(ownerQueryKey("owner-a", "embed-stats"), stats);

  // This is the exact React Query observer behavior used by the UI before
  // a replacement account's asynchronous data arrives.
  const b = new QueryObserver(client, {
    queryKey: ownerQueryKey("owner-b", "profile"),
    queryFn: async () => ({ id: "profile-b", user_id: "owner-b" }),
  });
  const privateLinks = new QueryObserver(client, {
    queryKey: ownerQueryKey("owner-b", "links", profile.id),
    queryFn: async () => [],
  });
  assert.equal(b.getCurrentResult().data, undefined);
  assert.equal(privateLinks.getCurrentResult().data, undefined);
  assert.equal(client.getQueryData(ownerQueryKey("owner-b", "embed-stats")), undefined);
  assert.equal(b.getCurrentResult().isPending, true);

  // An old-account mutation completing after a cache reset cannot populate
  // the new owner's scoped key.
  client.removeQueries({ queryKey: OWNER_QUERY_PREFIX });
  client.setQueryData(ownerQueryKey("owner-a", "profile"), profile);
  assert.equal(client.getQueryData(ownerQueryKey("owner-b", "profile")), undefined);
  client.removeQueries({ queryKey: OWNER_QUERY_PREFIX });
  assert.equal(client.getQueryData(ownerQueryKey("owner-a", "profile")), undefined);
  client.clear();
});

test("the authenticated outlet remains hidden during account transition", () => {
  assert.equal(ownerCanRender("owner-a", "owner-a", true), false);
  assert.equal(ownerCanRender("owner-a", null, false), false);
  assert.equal(ownerCanRender("owner-a", "owner-b", false), false);
  assert.equal(ownerCanRender("owner-b", "owner-b", false), true);
  assert.equal(isOwnerBoundary(undefined, "owner-a", "INITIAL_SESSION"), false);
  assert.equal(isOwnerBoundary("owner-a", null, "SIGNED_OUT"), true);
  assert.equal(isOwnerBoundary("owner-a", "owner-b", "SIGNED_IN"), true);
  assert.equal(isOwnerBoundary("owner-b", "owner-b", "SIGNED_IN"), false);
  assert.equal(isOwnerBoundary("owner-b", "owner-b", "TOKEN_REFRESHED"), false);
});
