// Runs the RM500 tests against the EMULATOR with a fake user.
// Start the emulator first, then run: npm run check

// Forces this script to use the emulator, never the real database
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";

const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMonthRange } = require("./alert");

initializeApp({ projectId: "pocketpal-f8202" });
const db = getFirestore();

const userRef = db.collection("users").doc("fake-test-user");
const expensesRef = userRef.collection("expenses");

function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

// Waits for the function to save the expected result
async function expectAlert(label, status, text) {
    let alert = {};
    for (let i = 0; i < 60; i++) {
        alert = (await userRef.get()).get("budgetAlert") || {};
        if (alert.status === status && alert.message.includes(text)) {
            console.log("PASS  " + label + " -> " + alert.status + " (" + alert.message + ")");
            return;
        }
        await sleep(500);
    }
    console.log("FAIL  " + label + " -> got " + JSON.stringify(alert));
    process.exitCode = 1;
}

function addExpense(id, amount, date) {
    return expensesRef.doc(id).set({
        name: "Fake item",
        amount: amount,
        category: "Food",
        createdAt: date || new Date()
    });
}

async function main() {
    // Remove data left over from an earlier run
    await db.recursiveDelete(userRef);
    await sleep(3000);

    await userRef.set({ monthlyBudget: 500 });
    // One second before this month started (Malaysia time)
    const lastMonth = new Date(getMonthRange(new Date()).start.getTime() - 1000);
    await addExpense("old", 1000, lastMonth);

    await addExpense("a", 395);
    await expectAlert("RM395 of RM500 (RM1000 from last month ignored)", "ok", "79%");

    await addExpense("b", 5);
    await expectAlert("RM400 of RM500", "warning", "80%");

    await addExpense("c", 100);
    await expectAlert("RM500 of RM500", "warning", "100%");

    await addExpense("d", 1);
    await expectAlert("RM501 of RM500", "exceeded", "RM 1.00");

    await expensesRef.doc("d").delete();
    await expectAlert("Delete RM1", "warning", "100%");

    await userRef.update({ monthlyBudget: 1000 });
    await expectAlert("Budget changed to RM1000", "ok", "50%");

    // Loop check: after things settle, the document must stop changing
    await sleep(5000);
    const first = (await userRef.get()).updateTime;
    await sleep(5000);
    const second = (await userRef.get()).updateTime;
    if (first.isEqual(second)) {
        console.log("PASS  No endless loop (document stopped changing)");
    } else {
        console.log("FAIL  Document keeps changing");
        process.exitCode = 1;
    }
}

main();
