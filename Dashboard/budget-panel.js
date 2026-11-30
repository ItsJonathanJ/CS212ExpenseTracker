// Dashboard/budget-panel.js
// Draws the budget form, budget cards, alerts and monthly comparison.

import { expenseManager } from "../expense.js";
import {
    currency, capitalize, setLimit, removeLimit,
    getBudgetStatuses, getMonthlyComparison, showBudgetAlerts
} from "../budgets.js";

const form = document.querySelector("#budget-form");
const message = document.querySelector("#budget-message");

// A small helper so we don't repeat createElement, className and textContent.
function makeElement(tag, className = "", text = "") {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

function createBudgetCard(status) {
    const card = makeElement("article", `budget-card ${status.level}`);

    const bar = makeElement("progress");
    bar.max = 100;
    bar.value = Math.min(status.percent, 100);
    bar.setAttribute("aria-label", `${status.category} budget used`);

    const remainingText = status.remaining < 0
        ? `${currency.format(-status.remaining)} over budget`
        : `${currency.format(status.remaining)} remaining`;

    const removeButton = makeElement("button", "btn btn-link btn-sm p-0", "Remove limit");
    removeButton.type = "button";
    removeButton.addEventListener("click", () => {
        removeLimit(status.category);
        renderBudgets();
    });

    card.append(
        makeElement("h3", "h5", capitalize(status.category)),
        makeElement("p", "mb-2", `${currency.format(status.spent)} of ${currency.format(status.limit)} spent`),
        bar,
        makeElement("strong", "d-block mb-2", remainingText),
        removeButton
    );
    return card;
}

// "+$25.00 (more)", "-$10.00 (less)" or "No change"
function describeChange(difference) {
    if (difference === 0) return "No change";
    const sign = difference > 0 ? "+" : "-";
    const word = difference > 0 ? "more" : "less";
    return `${sign}${currency.format(Math.abs(difference))} (${word})`;
}

function createComparisonRow(row) {
    const tableRow = makeElement("tr", row.name === "total" ? "fw-bold" : "");
    const changeClass = row.difference > 0 ? "spent-more" : row.difference < 0 ? "spent-less" : "";

    tableRow.append(
        makeElement("th", "", capitalize(row.name)),
        makeElement("td", "", currency.format(row.current)),
        makeElement("td", "", currency.format(row.previous)),
        makeElement("td", changeClass, describeChange(row.difference))
    );
    return tableRow;
}

function renderBudgets() {
    const cards = getBudgetStatuses().map(createBudgetCard);
    const list = document.querySelector("#budget-list");

    if (cards.length > 0) {
        list.replaceChildren(...cards);
    } else {
        list.replaceChildren(makeElement("p", "text-secondary", "No spending limits set yet."));
    }

    document.querySelector("#comparison-body")
        .replaceChildren(...getMonthlyComparison().map(createComparisonRow));

    showBudgetAlerts(document.querySelector("#budget-alerts"));
}

// Reload saved data first, so changes made elsewhere are included.
function reloadBudgets() {
    expenseManager.refresh();
    renderBudgets();
}

form.addEventListener("submit", event => {
    event.preventDefault();

    try {
        setLimit(form.elements.category.value, Number(form.elements.limit.value));
        message.textContent = "";
        form.reset();
        renderBudgets();
    } catch (error) {
        message.textContent = error.message;
    }
});

window.addEventListener("storage", reloadBudgets);  // another tab changed data
window.addEventListener("pageshow", reloadBudgets); // page opened, or Back button
