import { getRouteApi } from "@tanstack/react-router";

const authenticated = getRouteApi("/_authenticated");

/** Use the authenticated route's owner as the identity of all private cache entries. */
export function useOwnerId() {
  return authenticated.useRouteContext().user.id;
}
