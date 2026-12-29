import { createFileRoute } from "@tanstack/react-router";
import { OAuthConsent, oauthConsentOptions } from "@/components/oauth-consent";

/**
 * Legacy consent path, kept working until Supabase Auth's OAuth consent URL
 * is switched to /oauth/consent. Same page, no platform dependency.
 */
export const Route = createFileRoute("/.lovable/oauth/consent")({
  ...oauthConsentOptions,
  component: ConsentRoute,
});

function ConsentRoute() {
  const details = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  return <OAuthConsent details={details} authorizationId={authorization_id} />;
}
