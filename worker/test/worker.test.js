// Tests for the login check and the Worker. All data here is fake.

import test from "node:test";
import assert from "node:assert";
import { generateKeyPair, SignJWT, UnsecuredJWT } from "jose";
import { verifyFirebaseToken } from "../src/auth.js";
import { handleRequest } from "../src/handler.js";
import liveWorker from "../src/index.js";
import devWorker, { verifyEmulatorToken } from "../src/dev.js";

const PROJECT = "pocketpal-f8202";
const ISSUER = "https://securetoken.google.com/" + PROJECT;
const URL_LOCAL = "http://localhost:8787/";

// A test key that plays the part of Google's key
const google = await generateKeyPair("RS256");
const stranger = await generateKeyPair("RS256");

function signed(changes = {}, key = google.privateKey) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ sub: "fake-user", aud: PROJECT, iss: ISSUER, iat: now, exp: now + 3600, ...changes })
        .setProtectedHeader({ alg: "RS256" })
        .sign(key);
}

function unsigned(changes = {}) {
    const now = Math.floor(Date.now() / 1000);
    return new UnsecuredJWT({ sub: "fake-user", aud: PROJECT, iss: ISSUER, iat: now, exp: now + 3600, ...changes })
        .encode();
}

function request(headers = {}, url = URL_LOCAL, method = "GET") {
    return new Request(url, { method: method, headers: headers });
}

const options = {
    verifyToken: function (token) { return verifyFirebaseToken(token, google.publicKey); },
    firestoreUrl: "http://fake-firestore/v1"
};

// Replaces the internet with fake answers, and records what was asked
function fakeFirestore(t, httpStatus = 200) {
    const calls = [];
    t.mock.method(globalThis, "fetch", async function (url, init) {
        calls.push({ url: String(url), init: init });
        if (String(url).endsWith(":runQuery")) {
            return Response.json([
                { document: { fields: { amount: { integerValue: "400" } } } },
                { document: { fields: { amount: { doubleValue: 0.5 } } } }
            ], { status: httpStatus });
        }
        return Response.json({ fields: { monthlyBudget: { integerValue: "500" } } }, { status: httpStatus });
    });
    return calls;
}

function captureLogs(t) {
    const lines = [];
    for (const name of ["log", "warn", "error"]) {
        t.mock.method(console, name, function (entry) { lines.push(JSON.stringify(entry)); });
    }
    return lines;
}

test("a good token is accepted", async function () {
    assert.strictEqual(await verifyFirebaseToken(await signed(), google.publicKey), "fake-user");
});

test("wrong signature, project, issuer or expiry is rejected", async function () {
    const bad = [
        await signed({}, stranger.privateKey),
        await signed({ aud: "another-project" }),
        await signed({ iss: "https://securetoken.google.com/another-project" }),
        await signed({ exp: Math.floor(Date.now() / 1000) - 10 }),
        await signed({ sub: "" }),
        unsigned()
    ];
    for (const token of bad) {
        await assert.rejects(verifyFirebaseToken(token, google.publicKey));
    }
});

test("no login and a fake token get 401, and nothing is read", async function (t) {
    const calls = fakeFirestore(t);
    captureLogs(t);
    assert.strictEqual((await handleRequest(request(), options)).status, 401);
    const fake = await handleRequest(request({ Authorization: "Bearer fake-token" }), options);
    assert.strictEqual(fake.status, 401);
    assert.strictEqual(calls.length, 0);
});

test("the live Worker refuses an unsigned emulator token", async function (t) {
    const calls = fakeFirestore(t);
    captureLogs(t);
    const response = await liveWorker.fetch(request({ Authorization: "Bearer " + unsigned() }));
    assert.strictEqual(response.status, 401);
    assert.strictEqual(calls.length, 0);
});

test("the local shortcut refuses any address that is not this computer", async function () {
    const response = await devWorker.fetch(
        request({ Authorization: "Bearer " + unsigned() }, "https://pocketpal-budget-alert.example.workers.dev/"));
    assert.strictEqual(response.status, 404);
});

test("the local shortcut still checks project and expiry", function () {
    assert.strictEqual(verifyEmulatorToken(unsigned()), "fake-user");
    assert.throws(function () { verifyEmulatorToken(unsigned({ aud: "another-project" })); });
    assert.throws(function () { verifyEmulatorToken(unsigned({ exp: 1 })); });
});

test("reads only this user and this month, with the user's own token", async function (t) {
    const calls = fakeFirestore(t);
    captureLogs(t);
    const token = await signed();
    const response = await handleRequest(request({ Authorization: "Bearer " + token }), options);
    const result = await response.json();

    assert.strictEqual(result.status, "warning");   // 400.50 of 500
    for (const call of calls) {
        assert.ok(call.url.includes("/documents/users/fake-user"));
        assert.strictEqual(call.init.headers.Authorization, "Bearer " + token);
    }
    const query = JSON.parse(calls.find(function (c) { return c.init.method === "POST"; }).init.body);
    const filters = query.structuredQuery.where.compositeFilter.filters;
    assert.deepStrictEqual(filters.map(function (f) { return f.fieldFilter.op; }),
        ["GREATER_THAN_OR_EQUAL", "LESS_THAN"]);
});

test("logs never contain the token or amounts", async function (t) {
    fakeFirestore(t);
    const lines = captureLogs(t);
    const token = await signed();
    await handleRequest(request({ Authorization: "Bearer " + token }), options);

    assert.deepStrictEqual(lines, ['{"event":"budget_checked","httpStatus":200,"status":"warning"}']);
});

test("a Firestore failure gives a safe error", async function (t) {
    fakeFirestore(t, 403);
    const lines = captureLogs(t);
    const response = await handleRequest(request({ Authorization: "Bearer " + await signed() }), options);
    assert.strictEqual(response.status, 502);
    assert.ok(lines[0].includes("firestore_403"));
});

test("only our web addresses are allowed by the browser rule", async function (t) {
    captureLogs(t);
    for (const origin of ["https://pocketpal-f8202.web.app", "https://pocketpal-f8202.firebaseapp.com", "http://localhost:5000"]) {
        const response = await handleRequest(request({ Origin: origin }, URL_LOCAL, "OPTIONS"), options);
        assert.strictEqual(response.status, 204);
        assert.strictEqual(response.headers.get("Access-Control-Allow-Origin"), origin);
    }
    const other = await handleRequest(request({ Origin: "https://evil.example" }), options);
    assert.strictEqual(other.status, 403);
    assert.strictEqual(other.headers.get("Access-Control-Allow-Origin"), null);
});
