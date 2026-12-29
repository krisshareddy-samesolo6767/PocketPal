// The budget calculation only. No Firebase code here,
// so it is easy to test and change.

const DEFAULT_BUDGET = 1000;       // same as dashboard.js
const WARNING_PERCENT = 80;
const TIME_ZONE = "Asia/Kuala_Lumpur";

// The month of a date in Malaysia time, e.g. "2026-12"
function getMonth(date) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit"
    }).formatToParts(date);

    const year = parts.find(function (part) { return part.type === "year"; }).value;
    const month = parts.find(function (part) { return part.type === "month"; }).value;
    return year + "-" + month;
}

// First moment of this month and of next month, in Malaysia time
function getMonthRange(now) {
    const [year, month] = getMonth(now).split("-").map(Number);
    const nextYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;

    // Malaysia is always 8 hours ahead of UTC (+08:00)
    function firstDay(y, m) {
        return new Date(y + "-" + String(m).padStart(2, "0") + "-01T00:00:00+08:00");
    }

    return { start: firstDay(year, month), end: firstDay(nextYear, nextMonth) };
}

// Adds up the amounts and compares the total with the budget
function calculateAlert(amounts, monthlyBudget, month) {
    const budget = Number.isFinite(monthlyBudget) && monthlyBudget > 0
        ? monthlyBudget
        : DEFAULT_BUDGET;

    // Count in sen (whole numbers) to avoid decimal rounding mistakes
    const budgetSen = Math.round(budget * 100);
    let totalSen = 0;
    amounts.forEach(function (amount) {
        if (Number.isFinite(amount)) {
            totalSen += Math.round(amount * 100);
        }
    });

    // Rounded down, so 79.9% is never shown as 80%
    const percent = Math.floor((totalSen * 100) / budgetSen);

    let status;
    let message;

    if (totalSen > budgetSen) {
        status = "exceeded";
        message = "You have exceeded your budget for this month by RM " +
            ((totalSen - budgetSen) / 100).toFixed(2) + ".";
    } else if (totalSen * 100 >= budgetSen * WARNING_PERCENT) {
        status = "warning";
        message = "Warning: you have used " + percent + "% of your budget for this month.";
    } else {
        status = "ok";
        message = "You have used " + percent + "% of your budget for this month.";
    }

    return { status: status, message: message, month: month };
}

module.exports = { getMonth, getMonthRange, calculateAlert };
