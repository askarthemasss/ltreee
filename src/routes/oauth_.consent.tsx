import { createFileRoute } from "@tanstack/react-router";
import { OAuthConsent, oauthConsentOptions } from "@/components/oauth-consent";

/**
 * Canonical OAuth consent page. Point Supabase Auth's OAuth consent URL at
 * https://ltreee.app/oauth/consent — independent of any hosting platform.
 */
export const Route = createFileRoute("/oauth_/consent")({
  ...oauthConsentOptions,
  component: ConsentRoute,
});

function ConsentRoute() {
  const details = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  return <OAuthConsent details={details} authorizationId={authorization_id} />;
}
