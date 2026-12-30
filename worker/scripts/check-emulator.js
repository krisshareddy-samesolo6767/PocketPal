// Runs the RM500 tests against the LOCAL Worker and the EMULATOR,
// with fake users. Start both first, then run: npm run check
//
// All addresses are this computer (127.0.0.1), so real data is never touched.

import assert from "node:assert";
import { getMonth, getMonthRange } from "../src/alert.js";

const WORKER = "http://127.0.0.1:8787/";
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const USERS = "http://127.0.0.1:8080/v1/projects/pocketpal-f8202/databases/(default)/documents/users/";

async function newFakeUser() {
    // An anonymous user: no email or password needed
    const response = await fetch(AUTH + "/accounts:signUp?key=fake-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnSecureToken: true })
    });
    const user = await response.json();
    return { id: user.localId, token: user.idToken };
}

// Writes with the user's own token, so firestore.rules are checked too
async function save(user, path, fields) {
    const response = await fetch(USERS + path, {
        method: "PATCH",
        headers: { Authorization: "Bearer " + user.token },
        body: JSON.stringify({ fields: fields })
    });
    assert.ok(response.ok, "Could not save test data: " + response.status);
}

function addExpense(user, id, amount, date = new Date()) {
    return save(user, user.id + "/expenses/" + id, {
        name: { stringValue: "Fake item" },
        amount: { integerValue: String(amount) },
        category: { stringValue: "Food" },
        createdAt: { timestampValue: date.toISOString() }
    });
}

function callWorker(token) {
    return fetch(WORKER, { headers: token ? { Authorization: "Bearer " + token } : {} });
}

function report(label, passed, detail) {
    console.log((passed ? "PASS  " : "FAIL  ") + label + " -> " + detail);
    if (!passed) {
        process.exitCode = 1;
    }
}

async function expectStatus(user, label, expected) {
    const result = await (await callWorker(user.token)).json();
    report(label, result.status === expected,
        (result.status || "error") + " (" + (result.message || result.error) + ")");
}

const user = await newFakeUser();
await save(user, user.id, { monthlyBudget: { integerValue: "500" } });

// One second before this month started (Malaysia time)
const lastMonth = new Date(getMonthRange(new Date()).start.getTime() - 1000);
await addExpense(user, "old", 1000, lastMonth);
console.log("Checking month " + getMonth(new Date()) + " with a RM500 budget");

await addExpense(user, "a", 395);
await expectStatus(user, "RM395 (RM1000 from last month ignored)", "ok");
await addExpense(user, "b", 5);
await expectStatus(user, "RM400", "warning");
await addExpense(user, "c", 100);
await expectStatus(user, "RM500", "warning");
await addExpense(user, "d", 1);
await expectStatus(user, "RM501", "exceeded");

const noLogin = await callWorker();
report("No login", noLogin.status === 401, "HTTP " + noLogin.status);
const fakeToken = await callWorker("this-is-a-fake-token");
report("Fake token", fakeToken.status === 401, "HTTP " + fakeToken.status);

// firestore.rules: a second user must not read the first user's data
const stranger = await newFakeUser();
const peek = await fetch(USERS + user.id, { headers: { Authorization: "Bearer " + stranger.token } });
report("Another user reading this data", peek.status === 403, "HTTP " + peek.status);
