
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

// Starting monthly budget
let monthlyBudget = 1000;

// Starting total expenses
let totalExpenses = 0;

// Store expense records
let expenses = [];


// ======================================
// 3. UPDATE DASHBOARD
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
// 4. DISPLAY EXPENSES
// ======================================

function displayExpenses() {

    expenseSection.innerHTML = "<h2>Recent Expenses</h2>";

    if (expenses.length === 0) {
        expenseSection.innerHTML +=
            "<p>No expenses recorded yet.</p>";
        return;
    }

    expenses.forEach(function(expense, index) {

        const expenseItem = document.createElement("div");

        const expenseDetails = document.createElement("p");
        expenseDetails.textContent =
            expense.name + " - RM " +
            expense.amount.toFixed(2) +
            " (" + expense.category + ")";

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.type = "button";
        editButton.addEventListener("click", function() {
            editExpense(index);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.type = "button";
        deleteButton.addEventListener("click", function() {
            deleteExpense(index);
        });

        expenseItem.appendChild(expenseDetails);
        expenseItem.appendChild(editButton);
        expenseItem.appendChild(deleteButton);
        expenseItem.appendChild(document.createElement("hr"));

        expenseSection.appendChild(expenseItem);
    });
}


// ======================================
// 5. DISPLAY SPENDING SUMMARY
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

        expenses.forEach(function(expense) {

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
// 6. ADD NEW EXPENSE
// ======================================

expenseForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const name = expenseName.value.trim();
    const amount = Number(expenseAmount.value);
    const category = expenseCategory.value;

    if (!name || !Number.isFinite(amount) ||
        amount <= 0 || !category) {

        alert("Please enter valid expense details.");
        return;
    }

    const newExpense = {
        name: name,
        amount: amount,
        category: category
    };

    expenses.push(newExpense);

    totalExpenses += amount;

    updateDashboard();
    displayExpenses();
    displayCategorySummary();

    expenseForm.reset();
});


// ======================================
// 7. EDIT EXPENSE
// ======================================

function editExpense(index) {

    const expense = expenses[index];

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

    totalExpenses -= expense.amount;
    totalExpenses += amount;

    expense.name = newName.trim();
    expense.amount = amount;

    updateDashboard();
    displayExpenses();
    displayCategorySummary();
}


// ======================================
// 8. DELETE EXPENSE
// ======================================

function deleteExpense(index) {

    totalExpenses -= expenses[index].amount;

    expenses.splice(index, 1);

    updateDashboard();
    displayExpenses();
    displayCategorySummary();
}


// ======================================
// 9. UPDATE MONTHLY BUDGET
// ======================================

budgetForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const newBudget = Number(monthlyBudgetInput.value);

    if (!Number.isFinite(newBudget) || newBudget <= 0) {
        alert("Please enter a valid monthly budget.");
        return;
    }

    monthlyBudget = newBudget;

    updateDashboard();

    budgetForm.reset();

    alert("Monthly budget updated successfully!");
});


// ======================================
// 10. INITIAL DASHBOARD DISPLAY
// ======================================

updateDashboard();
displayExpenses();
displayCategorySummary();
