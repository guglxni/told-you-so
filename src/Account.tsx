import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import { ConvexProviderWithAuthKit } from "@convex-dev/workos";
import type { ConvexReactClient } from "convex/react";
import { go } from "./lib";
import { A } from "./parts";

function Buttons() {
  const { isLoading, user, signIn, signOut } = useAuth();
  if (isLoading) return null;
  if (!user) return <button className="plain" onClick={() => void signIn({ state: { back: location.pathname } })}>Sign in<span className="wide"> to keep your record</span></button>;
  return <><A to="/me">Your record</A><button className="plain" onClick={() => signOut({ returnTo: location.origin })}>Sign out</button></>;
}

/**
 * Loaded only when WORKOS_CLIENT_ID is set. It shares the one Convex client, so once you sign in every screen knows.
 * devMode keeps the session in this browser: without a domain of our own, Safari and Firefox would drop its cookie.
 */
export default function Account({ clientId, client }: { clientId: string; client: ConvexReactClient }) {
  return <AuthKitProvider clientId={clientId} redirectUri={`${location.origin}/callback`} devMode
    onRedirectCallback={({ state }) => { const back = (state as { back?: unknown } | null)?.back; go(typeof back === "string" && /^\/(?!\/)/.test(back) && back !== "/callback" ? back : "/me", true); }}>
    <ConvexProviderWithAuthKit client={client} useAuth={useAuth}><Buttons /></ConvexProviderWithAuthKit>
  </AuthKitProvider>;
}
