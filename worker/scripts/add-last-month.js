// Adds one FAKE expense dated last month to every test account
// in the EMULATOR. Run with: npm run add-last-month
//
// All addresses are this computer (127.0.0.1), so real data is never touched.
// "Bearer owner" is a special admin pass that only the emulator accepts.

import { getMonthRange } from "../src/alert.js";

const PROJECT = "projects/pocketpal-f8202";
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/";
const FIRESTORE = "http://127.0.0.1:8080/v1/" + PROJECT + "/databases/(default)/documents/";
const headers = { Authorization: "Bearer owner", "Content-Type": "application/json" };

// One day before this month started
const lastMonth = new Date(getMonthRange(new Date()).start.getTime() - 24 * 60 * 60 * 1000);

const response = await fetch(AUTH + PROJECT + "/accounts:query",
    { method: "POST", headers: headers, body: "{}" });
const users = (await response.json()).userInfo || [];

for (const user of users) {
    await fetch(FIRESTORE + "users/" + user.localId + "/expenses/last-month-item", {
        method: "PATCH",
        headers: headers,
        body: JSON.stringify({
            fields: {
                name: { stringValue: "Last month item" },
                amount: { integerValue: "50" },
                category: { stringValue: "Food" },
                createdAt: { timestampValue: lastMonth.toISOString() }
            }
        })
    });
}
console.log("Added a RM50 last-month expense to " + users.length + " test account(s).");
