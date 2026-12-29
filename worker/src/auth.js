// Checks that a Firebase ID token (the user's "login pass") is real.

import { createRemoteJWKSet, jwtVerify } from "jose";

export const PROJECT_ID = "pocketpal-f8202";

// Google's public keys. They prove that Google signed the token.
const googleKeys = createRemoteJWKSet(new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
));

// Throws if the token is bad. Returns the user's ID if it is good.
export async function verifyFirebaseToken(token, keys = googleKeys) {
    const { payload } = await jwtVerify(token, keys, {
        algorithms: ["RS256"],                                    // signature
        audience: PROJECT_ID,                                     // project ID
        issuer: "https://securetoken.google.com/" + PROJECT_ID,   // issuer
        requiredClaims: ["exp", "iat", "sub"]                     // expiry must exist
    });

    return getUserId(payload);
}

export function getUserId(payload) {
    if (typeof payload.sub !== "string" || payload.sub === "") {
        throw new Error("Token has no user ID");
    }
    return payload.sub;
}
