import type { AuthConfig } from "convex/server";
import { env } from "./_generated/server";

const id = env.WORKOS_CLIENT_ID; // public. Without it nobody can sign in, and everybody can still play.
const signedBy = { type: "customJwt" as const, algorithm: "RS256" as const, jwks: `https://api.workos.com/sso/jwks/${id}` };

export default {
  providers: id && id !== "off" ? [
    { ...signedBy, issuer: "https://api.workos.com/", applicationID: id },
    { ...signedBy, issuer: `https://api.workos.com/user_management/${id}` },
  ] : [],
} satisfies AuthConfig;
