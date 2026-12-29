// Adds one FAKE expense dated last month to every test account
// in the EMULATOR. Run with: npm run add-last-month

// Forces this script to use the emulator, never the real Firebase
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";

const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { getMonthRange } = require("./alert");

initializeApp({ projectId: "pocketpal-f8202" });

async function main() {
    const list = await getAuth().listUsers();
    // One day before this month started
    const lastMonth = new Date(getMonthRange(new Date()).start.getTime() - 24 * 60 * 60 * 1000);

    for (const user of list.users) {
        await getFirestore().collection("users").doc(user.uid)
            .collection("expenses").doc("last-month-item").set({
                name: "Last month item",
                amount: 50,
                category: "Food",
                createdAt: lastMonth
            });
    }
    console.log("Added a RM50 last-month expense to " + list.users.length + " test account(s).");
}

main();
