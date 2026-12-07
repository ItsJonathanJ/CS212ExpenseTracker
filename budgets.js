// budgets.js
// Spending limits and monthly math. It lives next to expense.js so that
// both the Dashboard and the expense form page can use it.

import { expenseManager } from "./expense.js";
import { getCurrentUser } from "./auth.js";

const EXPENSE_CATEGORIES = ["food", "transportation", "entertainment", "utilities", "other"];

const BUDGET_KEY_PREFIX = "expenseTracker.budgets.v1.";

export const currency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
});

export function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/*  saving limits  */

// Like expenses, each user gets their own save slot.
function budgetKey() {
    return BUDGET_KEY_PREFIX + getCurrentUser()?.id;
}

// Returns an object like { food: 200, utilities: 90 }
export function getLimits() {
    try {
        return JSON.parse(localStorage.getItem(budgetKey())) || {};
    } catch (error) {
        console.error("Could not read spending limits.", error);
        return {};
    }
}

function saveLimits(limits) {
    localStorage.setItem(budgetKey(), JSON.stringify(limits));
}

export function setLimit(category, amount) {
    if (!EXPENSE_CATEGORIES.includes(category) || !(amount >= 0.01)) {
        throw new Error("Choose a category and enter a limit of at least $0.01.");
    }
    saveLimits({ ...getLimits(), [category]: toCents(amount) / 100 });
}

export function removeLimit(category) {
    const limits = getLimits();
    delete limits[category];
    saveLimits(limits);
}

/*  calculations  */

// Adding whole cents avoids results like 0.1 + 0.2 = 0.30000000000000004
function toCents(amount) {
    return Math.round(amount * 100);
}

// A "month key" looks like "2026-11". An offset of -1 means last month.
export function getMonthKey(offset = 0, today = new Date()) {
    const date = new Date(today.getFullYear(), today.getMonth() + offset, 1);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${date.getFullYear()}-${month}`;
}

// Total spent (in cents) for one category during one month.
function spentCents(category, monthKey) {
    return expenseManager.getExpensesByCategory(category)
        .filter(expense => expense.date.startsWith(monthKey))
        .reduce((total, expense) => total + toCents(expense.amount), 0);
}

// One result for each category that has a limit.
export function getBudgetStatuses() {
    const limits = getLimits();
    const thisMonth = getMonthKey();

    return EXPENSE_CATEGORIES
        .filter(category => limits[category])
        .map(category => {
            const limit = toCents(limits[category]);
            const spent = spentCents(category, thisMonth);
            let level = "ok";

            if (spent > limit) {
                level = "over";
            } else if (spent === limit) {
                level = "reached";
            }

            return {
                category,
                level,
                limit: limit / 100,
                spent: spent / 100,
                remaining: (limit - spent) / 100,
                percent: (spent / limit) * 100
            };
        });
}

// This month vs. last month for every category, plus a total row.
export function getMonthlyComparison() {
    const rows = EXPENSE_CATEGORIES.map(category => ({
        name: category,
        current: spentCents(category, getMonthKey()),
        previous: spentCents(category, getMonthKey(-1))
    }));

    const total = { name: "total", current: 0, previous: 0 };
    rows.forEach(row => {
        total.current += row.current;
        total.previous += row.previous;
    });

    return [...rows, total].map(row => ({
        name: row.name,
        current: row.current / 100,
        previous: row.previous / 100,
        difference: (row.current - row.previous) / 100
    }));
}

/*  alerts  */

export function showBudgetAlerts(container) {
    const alerts = getBudgetStatuses()
        .filter(status => status.level !== "ok")
        .map(status => {
            const isOver = status.level === "over";
            const box = document.createElement("div");
            box.className = `alert ${isOver ? "alert-danger" : "alert-warning"}`;
            box.textContent = isOver
                ? `${capitalize(status.category)} is over its monthly limit by ${currency.format(-status.remaining)}.`
                : `${capitalize(status.category)} has reached its ${currency.format(status.limit)} monthly limit.`;
            return box;
        });

    container.replaceChildren(...alerts);
}
