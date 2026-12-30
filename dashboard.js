// ======================================
// 0. FIRESTORE SETUP
// ======================================

// Firestore structure:
// users/{userId}                 -> stores monthlyBudget
// users/{userId}/expenses/{id}   -> stores each expense
// Both are set after Firebase confirms who is logged in
let userRef;
let expensesRef;


// ======================================
// 1. GET HTML ELEMENTS
// ======================================

// Expense form
const expenseForm = document.getElementById("expenseForm");

// Expense input fields
const expenseName = document.getElementById("expenseName");
const expenseAmount = document.getElementById("expenseAmount");
const expenseCategory = document.getElementById("expenseCategory");

// Budget form
const budgetForm = document.getElementById("budgetForm");
const monthlyBudgetInput = document.getElementById("monthlyBudgetInput");

// Dashboard sections
const sections = document.querySelectorAll(".expense-section");
const expenseSection = sections[2];
const categorySummary = document.getElementById("categorySummary");

// Dashboard summary cards
const summaryCards = document.querySelectorAll(".summary-card");


// ======================================
// 2. STARTING VALUES
// ======================================

// Default monthly budget (used if the user has not set one yet)
let monthlyBudget = 1000;

// Total of all expenses
let totalExpenses = 0;

// Expense records loaded from Firestore
let expenses = [];


// This month in Malaysia time, e.g. "2026-12"
function getMonth(date) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kuala_Lumpur",
        year: "numeric",
        month: "2-digit"
    }).formatToParts(date);

    const year = parts.find(function(part) { return part.type === "year"; }).value;
    const month = parts.find(function(part) { return part.type === "month"; }).value;
    return year + "-" + month;
}

function isThisMonth(expense) {
    return !!expense.createdAt &&
        getMonth(expense.createdAt.toDate()) === getMonth(new Date());
}

// The Cloudflare Worker: local one when testing, live one otherwise
const WORKER_URL = location.port === "5000" &&
    (location.hostname === "localhost" || location.hostname === "127.0.0.1")
    ? "http://127.0.0.1:8787/"
    : "https://pocketpal-budget-alert.pocketpal-team.workers.dev/";

// The alert message goes above the summary cards.
// If the cards are not on the page, there is no alert (and no crash).
let alertBox = null;
const summarySection = document.querySelector(".summary-cards");

if (summarySection) {
    alertBox = document.createElement("p");
    alertBox.setAttribute("role", "alert");
    alertBox.style.fontWeight = "bold";
    alertBox.style.marginBottom = "20px";
    summarySection.before(alertBox);
} else {
    console.warn("Budget alert skipped: .summary-cards not found.");
}

// Each check gets a number, so an old slow answer cannot replace a newer one
let latestCheck = 0;

async function checkBudget() {
    if (!alertBox) {
        return;
    }

    const myCheck = ++latestCheck;
    const colors = { ok: "#315c4c", warning: "#b45309", exceeded: "#b91c1c" };

    try {
        const token = await firebase.auth().currentUser.getIdToken();
        const response = await fetch(WORKER_URL, {
            headers: { Authorization: "Bearer " + token }
        });
        if (!response.ok) {
            throw new Error("Worker answered " + response.status);
        }
        const result = await response.json();

        if (myCheck !== latestCheck) return;   // a newer check exists
        alertBox.textContent = result.message;
        alertBox.style.color = colors[result.status];

    } catch (error) {
        if (myCheck !== latestCheck) return;
        console.warn("Budget check failed:", error);
        alertBox.textContent = "Budget alert is not available right now.";
        alertBox.style.color = "#666";
    }
}


// ======================================
// 3. LOAD DATA FROM FIRESTORE
// ======================================

async function loadData() {

    // Ask the Worker for the alert. No "await", so the dashboard does not wait.
    checkBudget();

    try {
        // Load the monthly budget
        const userDoc = await userRef.get();

        if (userDoc.exists && userDoc.data().monthlyBudget) {
            monthlyBudget = userDoc.data().monthlyBudget;
        }

        // Load expenses, newest first
        const snapshot = await expensesRef
            .orderBy("createdAt", "desc")
            .get();

        expenses = snapshot.docs.map(function(doc) {
            return { id: doc.id, ...doc.data() };
        });

        // Recalculate total expenses (this month only)
        totalExpenses = 0;
        expenses.filter(isThisMonth).forEach(function(expense) {
            totalExpenses += expense.amount;
        });

        updateDashboard();
        displayExpenses();
        displayCategorySummary();

    } catch (error) {
        console.error("Failed to load data:", error);
        alert("Failed to load data from the database.");
    }
}


// ======================================
// 4. UPDATE DASHBOARD
// ======================================

function updateDashboard() {

    const remainingBalance = monthlyBudget - totalExpenses;

    summaryCards[0].querySelector("p").textContent =
        "RM " + monthlyBudget.toFixed(2);

    summaryCards[1].querySelector("p").textContent =
        "RM " + totalExpenses.toFixed(2);

    summaryCards[2].querySelector("p").textContent =
        "RM " + remainingBalance.toFixed(2);
}


// ======================================
// 5. DISPLAY EXPENSES (HISTORY)
// ======================================

function displayExpenses() {

    expenseSection.innerHTML = "<h2>Recent Expenses</h2>";

    if (expenses.length === 0) {
        expenseSection.innerHTML +=
            "<p>No expenses recorded yet.</p>";
        return;
    }

    expenses.forEach(function(expense) {

        const expenseItem = document.createElement("div");

        // Format the date the expense was added
        let dateText = "";
        if (expense.createdAt) {
            dateText = expense.createdAt
                .toDate()
                .toLocaleDateString("en-MY") + " | ";
        }

        const expenseDetails = document.createElement("p");
        expenseDetails.textContent =
            dateText +
            expense.name + " - RM " +
            expense.amount.toFixed(2) +
            " (" + expense.category + ")";

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.type = "button";
        editButton.addEventListener("click", function() {
            editExpense(expense);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.type = "button";
        deleteButton.addEventListener("click", function() {
            deleteExpense(expense);
        });

        expenseItem.appendChild(expenseDetails);
        expenseItem.appendChild(editButton);
        expenseItem.appendChild(deleteButton);
        expenseItem.appendChild(document.createElement("hr"));

        expenseSection.appendChild(expenseItem);
    });
}


// ======================================
// 6. DISPLAY SPENDING SUMMARY
// ======================================

function displayCategorySummary() {

    // Clear the previous summary
    categorySummary.innerHTML = "";

    // List of expense categories
    const categories = [
        "Food",
        "Transportation",
        "Shopping",
        "Entertainment"
    ];

    // Check whether expenses exist
    if (expenses.length === 0) {
        categorySummary.textContent =
            "No spending data available yet.";
        return;
    }

    // Calculate total spending for each category
    categories.forEach(function(category) {

        let categoryTotal = 0;

        expenses.filter(isThisMonth).forEach(function(expense) {
            if (expense.category === category) {
                categoryTotal += expense.amount;
            }
        });

        // Calculate percentage of all recorded expenses
        const percentage = totalExpenses > 0
            ? (categoryTotal / totalExpenses) * 100
            : 0;

        // Create category heading
        const heading = document.createElement("h3");
        heading.textContent =
            category + " - RM " + categoryTotal.toFixed(2);

        // Create background bar
        const barBackground = document.createElement("div");
        barBackground.style.backgroundColor = "#e5f0e9";
        barBackground.style.height = "14px";
        barBackground.style.borderRadius = "10px";
        barBackground.style.margin = "10px 0 20px";

        // Create coloured progress bar
        const bar = document.createElement("div");
        bar.style.backgroundColor = "#315c4c";
        bar.style.height = "14px";
        bar.style.width = percentage + "%";
        bar.style.borderRadius = "10px";

        // Add the progress bar
        barBackground.appendChild(bar);

        categorySummary.appendChild(heading);
        categorySummary.appendChild(barBackground);
    });
}


// ======================================
// 7. ADD NEW EXPENSE (SAVE TO FIRESTORE)
// ======================================

expenseForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const name = expenseName.value.trim();
    const amount = Number(expenseAmount.value);
    const category = expenseCategory.value;

    if (!name || !Number.isFinite(amount) ||
        amount <= 0 || !category) {

        alert("Please enter valid expense details.");
        return;
    }

    try {
        await expensesRef.add({
            name: name,
            amount: amount,
            category: category,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        expenseForm.reset();
        await loadData();

    } catch (error) {
        console.error("Failed to add expense:", error);
        alert("Failed to add expense.");
    }
});


// ======================================
// 8. EDIT EXPENSE (UPDATE IN FIRESTORE)
// ======================================

async function editExpense(expense) {

    const newName = prompt(
        "Enter new expense name:",
        expense.name
    );

    if (newName === null || newName.trim() === "") {
        return;
    }

    const newAmount = prompt(
        "Enter new amount:",
        expense.amount
    );

    if (newAmount === null || newAmount.trim() === "") {
        return;
    }

    const amount = Number(newAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Please enter a valid amount.");
        return;
    }

    try {
        await expensesRef.doc(expense.id).update({
            name: newName.trim(),
            amount: amount
        });

        await loadData();

    } catch (error) {
        console.error("Failed to edit expense:", error);
        alert("Failed to edit expense.");
    }
}


// ======================================
// 9. DELETE EXPENSE (REMOVE FROM FIRESTORE)
// ======================================

async function deleteExpense(expense) {

    if (!confirm("Delete \"" + expense.name + "\"?")) {
        return;
    }

    try {
        await expensesRef.doc(expense.id).delete();
        await loadData();

    } catch (error) {
        console.error("Failed to delete expense:", error);
        alert("Failed to delete expense.");
    }
}


// ======================================
// 10. UPDATE MONTHLY BUDGET (SAVE TO FIRESTORE)
// ======================================

budgetForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const newBudget = Number(monthlyBudgetInput.value);

    if (!Number.isFinite(newBudget) || newBudget <= 0) {
        alert("Please enter a valid monthly budget.");
        return;
    }

    try {
        await userRef.set(
            { monthlyBudget: newBudget },
            { merge: true }
        );

        monthlyBudget = newBudget;
        updateDashboard();
        checkBudget();
        budgetForm.reset();

        alert("Monthly budget updated successfully!");

    } catch (error) {
        console.error("Failed to update budget:", error);
        alert("Failed to update budget.");
    }
});


// ======================================
// 11. AUTHENTICATION AND INITIAL LOAD
// ======================================

firebase.auth().onAuthStateChanged(function(user) {
    if (!user) {
        window.location.replace("login.html");
        return;
    }
    userRef = db.collection("users").doc(user.uid);
    expensesRef = userRef.collection("expenses");
    document.querySelector("main").style.display = "";
    loadData();
});

document.getElementById("logoutBtn").addEventListener("click", async function(event) {
    event.preventDefault();
    try {
        await firebase.auth().signOut();
    } catch (error) {
        alert("Failed to log out. Please try again.");
    }
});