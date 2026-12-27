export type OwnerQueryName =
  "profile" | "session" | "links" | "projects" | "embed-stats" | "arena-stats";

export const OWNER_QUERY_PREFIX = ["owner"] as const;

export function ownerQueryKey(ownerId: string, name: OwnerQueryName, profileId?: string) {
  return [...OWNER_QUERY_PREFIX, ownerId, name, profileId ?? null] as const;
}

/** Only render the authenticated route after its verified owner and the
 * current client session agree. This also remounts owner-specific UI state. */
export function ownerCanRender(routeOwner: string, sessionOwner: string | null, loading: boolean) {
  return !loading && sessionOwner === routeOwner;
}

export function isOwnerBoundary(
  previous: string | null | undefined,
  next: string | null,
  event: string,
) {
  return event === "SIGNED_OUT" || (previous !== undefined && previous !== next);
}
