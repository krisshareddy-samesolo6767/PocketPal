// FOR LOCAL TESTING ONLY (npm run dev). Never deployed:
// wrangler.jsonc deploys index.js, which does not import this file.
//
// Login tokens from the Firebase emulator are NOT signed, so we cannot
// check a signature here. We still check project ID, issuer and expiry.

import { decodeJwt, decodeProtectedHeader } from "jose";
import { handleRequest } from "./handler.js";
import { PROJECT_ID, getUserId } from "./auth.js";

export function verifyEmulatorToken(token) {
    const header = decodeProtectedHeader(token);
    const payload = decodeJwt(token);
    const now = Math.floor(Date.now() / 1000);

    if (header.alg !== "none" ||
        payload.aud !== PROJECT_ID ||
        payload.iss !== "https://securetoken.google.com/" + PROJECT_ID ||
        !(payload.exp > now)) {
        throw new Error("Not a valid emulator token");
    }
    return getUserId(payload);
}

export default {
    fetch(request) {
        // Second lock: refuse to work on any address except this computer
        const host = new URL(request.url).hostname;
        if (host !== "localhost" && host !== "127.0.0.1") {
            return new Response("Not found", { status: 404 });
        }
        return handleRequest(request, {
            verifyToken: verifyEmulatorToken,
            firestoreUrl: "http://127.0.0.1:8080/v1"
        });
    }
};
