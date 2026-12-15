import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  incomeExpenseTrendColors,
  incomeExpenseTrendLines,
  incomeExpenseTrendTick,
} from "./incomeExpenseTrend";

describe("incomeExpenseTrendLines", () => {
  it("draws income in accent-green and expense in accent-orange-deep", () => {
    assert.deepEqual(incomeExpenseTrendLines(), [
      { key: "income", name: "Income", stroke: "#1aae39" },
      { key: "expense", name: "Expense", stroke: "#793400" },
    ]);
    assert.equal(incomeExpenseTrendColors.income, "#1aae39");
    assert.equal(incomeExpenseTrendColors.expense, "#793400");
  });

  it("shortens a month-year axis label to the month", () => {
    assert.equal(incomeExpenseTrendTick("Jan 2026"), "Jan");
    assert.equal(incomeExpenseTrendTick("  Dec 2025 "), "Dec");
    assert.equal(incomeExpenseTrendTick(""), "");
  });
});
