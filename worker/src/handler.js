// What happens for each request to the Worker.
// Never log tokens, emails, expense names or amounts.

import { getMonth, getMonthRange, calculateAlert } from "./alert.js";
import { readBudget, readExpenseAmounts, FirestoreError } from "./firestore.js";

// Only these web pages may call the Worker from a browser
export const ALLOWED_ORIGINS = [
    "https://pocketpal-f8202.web.app",
    "https://pocketpal-f8202.firebaseapp.com",
    "http://localhost:5000"
];

function reply(body, httpStatus, origin) {
    const headers = { "Cache-Control": "no-store", Vary: "Origin" };
    if (ALLOWED_ORIGINS.includes(origin)) {
        headers["Access-Control-Allow-Origin"] = origin;
        headers["Access-Control-Allow-Methods"] = "GET";
        headers["Access-Control-Allow-Headers"] = "Authorization";
    }
    if (body === null) {
        return new Response(null, { status: httpStatus, headers: headers });
    }
    return Response.json(body, { status: httpStatus, headers: headers });
}

// options.verifyToken  - function that checks the token
// options.firestoreUrl - real Firestore, or the emulator
export async function handleRequest(request, options) {
    const origin = request.headers.get("Origin");

    if (origin && !ALLOWED_ORIGINS.includes(origin)) {
        console.warn({ event: "blocked_origin", httpStatus: 403 });
        return reply({ error: "Not allowed" }, 403, origin);
    }
    // The browser asks "may I call you?" before the real request
    if (request.method === "OPTIONS") {
        return reply(null, 204, origin);
    }
    if (request.method !== "GET") {
        return reply({ error: "Use GET" }, 405, origin);
    }

    // 1. Who is asking?
    const header = request.headers.get("Authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) {
        console.warn({ event: "no_login", httpStatus: 401 });
        return reply({ error: "Please log in" }, 401, origin);
    }

    let userId;
    try {
        userId = await options.verifyToken(token);
    } catch (error) {
        console.warn({ event: "bad_token", httpStatus: 401, reason: error.code || error.name });
        return reply({ error: "Please log in again" }, 401, origin);
    }

    // 2. Read this user's data for this month, then calculate
    try {
        const now = new Date();
        const [budget, amounts] = await Promise.all([
            readBudget(options.firestoreUrl, userId, token),
            readExpenseAmounts(options.firestoreUrl, userId, token, getMonthRange(now))
        ]);
        const result = calculateAlert(amounts, budget, getMonth(now));

        console.log({ event: "budget_checked", httpStatus: 200, status: result.status });
        return reply(result, 200, origin);
    } catch (error) {
        // Log the kind of error only, never the data
        console.error({
            event: "check_failed",
            httpStatus: 502,
            reason: error instanceof FirestoreError ? "firestore_" + error.httpStatus : error.name
        });
        return reply({ error: "Could not check the budget" }, 502, origin);
    }
}
