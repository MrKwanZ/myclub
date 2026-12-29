import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  dashboardGreeting,
  formatUsdAccounting,
  formatUsdInteger,
  incomingEventMessage,
  incomingEventTitle,
  isWithinHoursOfStart,
  last12MonthsIncomeExpense,
  monthlyBalances,
  recentSixMonths,
  recentTransactions,
  scoreResultClass,
  shouldRemindEventReply,
} from "./index.ts";

describe("dashboard greeting", () => {
  const morning = new Date(2026, 10, 26, 8, 15);
  const noon = new Date(2026, 10, 26, 12, 0);
  const evening = new Date(2026, 10, 26, 18, 0);

  it("greets by the local hour and the person's name", () => {
    assert.equal(dashboardGreeting("Alex", morning), "Good morning, Alex");
    assert.equal(dashboardGreeting("Alex", new Date(2026, 10, 26, 11, 59)), "Good morning, Alex");
    assert.equal(dashboardGreeting("Alex", noon), "Good afternoon, Alex");
    assert.equal(dashboardGreeting("Alex", new Date(2026, 10, 26, 17, 59)), "Good afternoon, Alex");
    assert.equal(dashboardGreeting("Alex", evening), "Good evening, Alex");
    assert.equal(dashboardGreeting("  Sam Striker  ", morning), "Good morning, Sam Striker");
  });

  it("omits the name when it is blank", () => {
    assert.equal(dashboardGreeting("   ", morning), "Good morning");
  });
});

describe("USD currency integers", () => {
  it("formats a balance or amount as whole dollars with the USD sign", () => {
    assert.equal(formatUsdInteger("1000.00"), "$1,000");
    assert.equal(formatUsdInteger(750), "$750");
    assert.equal(formatUsdInteger("1200.50"), "$1,201");
    assert.equal(formatUsdInteger(-20.4), "-$20");
  });

  it("returns nothing when the amount is missing or not a number", () => {
    assert.equal(formatUsdInteger(""), null);
    assert.equal(formatUsdInteger(null), null);
    assert.equal(formatUsdInteger("nope"), null);
  });

  it("brackets negative balances with accounting format", () => {
    assert.equal(formatUsdAccounting(1000), "$1,000");
    assert.equal(formatUsdAccounting(0), "$0");
    assert.equal(formatUsdAccounting(-0.2), "$0");
    assert.equal(formatUsdAccounting("-250.00"), "($250)");
    assert.equal(formatUsdAccounting(-1200.5), "($1,201)");
    assert.equal(formatUsdAccounting(null), null);
    assert.equal(formatUsdAccounting(""), null);
  });
});

describe("match score color", () => {
  it("uses green for a win, red for a loss, and the default color for a draw", () => {
    assert.equal(scoreResultClass("win"), "score-win");
    assert.equal(scoreResultClass("loss"), "score-loss");
    assert.equal(scoreResultClass("draw"), undefined);
    assert.equal(scoreResultClass(null), undefined);
  });
});

describe("incoming event notice", () => {
  const event = { name: "Notify Training", date: "2026-11-30", startTime: "19:00" };

  it("names the event and when it starts", () => {
    assert.equal(incomingEventTitle, "Incoming Event");
    assert.equal(
      incomingEventMessage(event),
      "Incoming Notify Training on Monday 30 November, 19:00.",
    );
  });

  it("keeps the reply reminder only when asked", () => {
    assert.equal(
      incomingEventMessage(event, true),
      "Incoming Notify Training on Monday 30 November, 19:00. Please reply your availability",
    );
  });

  it("falls back when the event has no name", () => {
    assert.equal(
      incomingEventMessage({ name: "  ", date: "2026-11-30", startTime: "19:00" }),
      "Incoming the event on Monday 30 November, 19:00.",
    );
  });

  it("reminds only a linked player who has not replied", () => {
    assert.equal(shouldRemindEventReply("player", true, "unanswered"), true);
    assert.equal(shouldRemindEventReply("player", true, null), true);
    assert.equal(shouldRemindEventReply("player", true, "present"), false);
    assert.equal(shouldRemindEventReply("player", false, "unanswered"), false);
    assert.equal(shouldRemindEventReply("manager", true, "unanswered"), false);
  });
});

describe("monthly balances", () => {
  it("carries each month's balance into the next month", () => {
    const result = monthlyBalances(
      [
        { date: "2026-01-10", type: "income", amount: "2000.00" },
        { date: "2026-02-05", type: "income", amount: "1000.00" },
        { date: "2026-02-20", type: "expense", amount: "500.00" },
      ],
      new Date(2026, 1, 15),
    );
    assert.deepEqual(result, [
      { month: "2026-01", label: "Jan 2026", balance: 2000 },
      { month: "2026-02", label: "Feb 2026", balance: 2500 },
    ]);
  });

  it("includes months with no transactions through the current month", () => {
    const result = monthlyBalances(
      [
        { date: "2026-01-10", type: "income", amount: "2000.00" },
        { date: "2026-03-02", type: "expense", amount: "400.00" },
      ],
      new Date(2026, 3, 8),
    );
    assert.deepEqual(result, [
      { month: "2026-01", label: "Jan 2026", balance: 2000 },
      { month: "2026-02", label: "Feb 2026", balance: 2000 },
      { month: "2026-03", label: "Mar 2026", balance: 1600 },
      { month: "2026-04", label: "Apr 2026", balance: 1600 },
    ]);
  });

  it("returns an empty array when there are no valid transactions", () => {
    assert.deepEqual(monthlyBalances([]), []);
  });
});

describe("last 12 months income and expense", () => {
  it("builds 12 chronological months, aggregates income/expense, and computes net balance", () => {
    const now = new Date(2026, 11, 1); // Dec 2026 -> Jan 2026 .. Dec 2026
    const result = last12MonthsIncomeExpense(
      [
        { date: "2025-12-15", type: "income", amount: "9999.00" }, // outside 12-month window
        { date: "2026-01-10", type: "income", amount: "1000.00" },
        { date: "2026-01-20", type: "expense", amount: "400.00" },
        { date: "2026-12-01", type: "expense", amount: "800.00" },
      ],
      now,
    );

    assert.equal(result.months.length, 12);
    assert.equal(result.months[0].month, "2026-01");
    assert.equal(result.months[0].income, 1000);
    assert.equal(result.months[0].expense, 400);
    assert.equal(result.months[11].month, "2026-12");
    assert.equal(result.months[11].income, 0);
    assert.equal(result.months[11].expense, 800);
    assert.equal(result.balance, -200);
  });

  it("returns 12 zeroed months and 0 balance when there are no transactions", () => {
    const now = new Date(2026, 2, 15); // Mar 2026 -> Apr 2025 .. Mar 2026
    const result = last12MonthsIncomeExpense([], now);
    assert.equal(result.months.length, 12);
    assert.equal(result.months[0].month, "2025-04");
    assert.equal(result.months[11].month, "2026-03");
    assert.equal(result.balance, 0);
  });

  it("keeps only the most recent six months", () => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"];
    assert.deepEqual(recentSixMonths(months), ["Mar", "Apr", "May", "Jun", "Jul", "Aug"]);
    assert.deepEqual(recentSixMonths(["Jan", "Feb"]), ["Jan", "Feb"]);
  });
});

describe("recent transactions", () => {
  it("orders transactions by date descending and limits to 5", () => {
    const rows = [
      { id: "1", date: "2026-11-01" },
      { id: "2", date: "2026-11-05" },
      { id: "3", date: "2026-11-03" },
      { id: "4", date: "2026-11-06" },
      { id: "5", date: "2026-11-02" },
      { id: "6", date: "2026-11-04" },
    ];
    assert.deepEqual(
      recentTransactions(rows, 5).map((r) => r.id),
      ["4", "2", "6", "3", "5"],
    );
  });
});

describe("12-hour RSVP lock", () => {
  it("returns true when the event begins within 12 hours or has started", () => {
    const now = new Date(2026, 11, 1, 10, 0);
    assert.equal(isWithinHoursOfStart("2026-12-01", "22:00", 12, now), true);
    assert.equal(isWithinHoursOfStart("2026-12-01", "18:00", 12, now), true);
    assert.equal(isWithinHoursOfStart("2026-12-01", "09:00", 12, now), true);
  });

  it("returns false when the event is more than 12 hours away", () => {
    const now = new Date(2026, 11, 1, 10, 0);
    assert.equal(isWithinHoursOfStart("2026-12-01", "22:01", 12, now), false);
    assert.equal(isWithinHoursOfStart("2026-12-02", "10:00", 12, now), false);
  });
});
