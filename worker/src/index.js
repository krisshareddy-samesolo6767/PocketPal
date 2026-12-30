// THE LIVE WORKER. It always checks the token's signature with Google.

import { handleRequest } from "./handler.js";
import { verifyFirebaseToken } from "./auth.js";

export default {
    fetch(request) {
        return handleRequest(request, {
            verifyToken: function (token) { return verifyFirebaseToken(token); },
            firestoreUrl: "https://firestore.googleapis.com/v1"
        });
    }
};
