// Reads data with the Firestore REST API, using the USER'S OWN token.
// So our Firestore rules apply, and the Worker needs no secret key.

import { PROJECT_ID } from "./auth.js";

const DOCUMENTS = "/projects/" + PROJECT_ID + "/databases/(default)/documents";

export class FirestoreError extends Error {
    constructor(httpStatus) {
        super("Firestore request failed");
        this.httpStatus = httpStatus;
    }
}

// Firestore sends numbers as { integerValue: "5" } or { doubleValue: 5.5 }
function toNumber(value) {
    if (!value) {
        return undefined;
    }
    if (value.integerValue !== undefined) {
        return Number(value.integerValue);
    }
    return value.doubleValue;
}

// The user's monthly budget, or undefined if not set
export async function readBudget(firestoreUrl, userId, token) {
    const response = await fetch(
        firestoreUrl + DOCUMENTS + "/users/" + encodeURIComponent(userId),
        { headers: { Authorization: "Bearer " + token } }
    );

    if (response.status === 404) {
        return undefined;   // new user with no budget saved yet
    }
    if (!response.ok) {
        throw new FirestoreError(response.status);
    }

    const document = await response.json();
    return toNumber(document.fields && document.fields.monthlyBudget);
}

// The amounts of the expenses inside the date range only
export async function readExpenseAmounts(firestoreUrl, userId, token, range) {
    function createdAt(operator, date) {
        return {
            fieldFilter: {
                field: { fieldPath: "createdAt" },
                op: operator,
                value: { timestampValue: date.toISOString() }
            }
        };
    }

    const response = await fetch(
        firestoreUrl + DOCUMENTS + "/users/" + encodeURIComponent(userId) + ":runQuery",
        {
            method: "POST",
            headers: {
                Authorization: "Bearer " + token,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                structuredQuery: {
                    from: [{ collectionId: "expenses" }],
                    // Ask for the amount only, not the expense names
                    select: { fields: [{ fieldPath: "amount" }] },
                    where: {
                        compositeFilter: {
                            op: "AND",
                            filters: [
                                createdAt("GREATER_THAN_OR_EQUAL", range.start),
                                createdAt("LESS_THAN", range.end)
                            ]
                        }
                    }
                }
            })
        }
    );

    if (!response.ok) {
        throw new FirestoreError(response.status);
    }

    const rows = await response.json();
    return rows
        .filter(function (row) { return row.document; })
        .map(function (row) {
            return toNumber(row.document.fields && row.document.fields.amount);
        });
}
