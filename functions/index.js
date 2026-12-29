// PocketPal Cloud Functions: spending alert at 80% of the budget

const { setGlobalOptions } = require("firebase-functions");
const { onDocumentWritten } = require("firebase-functions/firestore");
const logger = require("firebase-functions/logger");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMonth, getMonthRange, calculateAlert } = require("./alert");

initializeApp();
const db = getFirestore();

// Same location as our Firestore database
setGlobalOptions({ region: "asia-southeast1", maxInstances: 10 });

// Reads this month's expenses and saves the result in budgetAlert.
// Never log expense names or emails.
async function updateBudgetAlert(userId, reason) {
    const userRef = db.collection("users").doc(userId);
    const now = new Date();
    const range = getMonthRange(now);

    // A transaction makes sure two quick changes cannot save an old total
    const result = await db.runTransaction(async function (transaction) {
        const userDoc = await transaction.get(userRef);
        const snapshot = await transaction.get(
            userRef.collection("expenses")
                .where("createdAt", ">=", range.start)
                .where("createdAt", "<", range.end)
        );

        const userData = userDoc.data() || {};
        const amounts = snapshot.docs.map(function (doc) {
            return doc.get("amount");
        });
        const alert = calculateAlert(amounts, userData.monthlyBudget, getMonth(now));

        // Only save if something is different
        const old = userData.budgetAlert || {};
        const changed = old.status !== alert.status ||
            old.message !== alert.message ||
            old.month !== alert.month;

        if (changed) {
            transaction.set(userRef, { budgetAlert: alert }, { merge: true });
        }

        return { alert: alert, saved: changed, expenseCount: amounts.length };
    });

    logger.info("Budget checked", {
        userId: userId,
        reason: reason,
        status: result.alert.status,
        month: result.alert.month,
        expenseCount: result.expenseCount,
        saved: result.saved
    });
}

// Trigger 1: an expense is added, edited or deleted
exports.onExpenseChange = onDocumentWritten(
    "users/{userId}/expenses/{expenseId}",
    function (event) {
        return updateBudgetAlert(event.params.userId, "expense changed");
    }
);

// Trigger 2: the user's document changes. Continue only if the budget changed.
// Saving budgetAlert also changes this document, so this check stops a loop.
exports.onBudgetChange = onDocumentWritten(
    "users/{userId}",
    function (event) {
        const before = event.data.before.data() || {};
        const after = event.data.after.data();

        if (!after || before.monthlyBudget === after.monthlyBudget) {
            logger.info("Skipped: monthlyBudget did not change", {
                userId: event.params.userId
            });
            return null;
        }

        return updateBudgetAlert(event.params.userId, "budget changed");
    }
);
