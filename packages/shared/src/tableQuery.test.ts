import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compareSortValues,
  matchesAtLeast,
  matchesDateRange,
  matchesExactNumber,
  matchesText,
  queryFinanceRows,
  queryInventoryRows,
  queryRosterRows,
  sliderCeiling,
  type ColumnSort,
  type FinanceFilters,
  type InventoryFilters,
  type RosterFilters,
} from "./index.ts";

const rosterFilters: RosterFilters = {
  search: "",
  name: "",
  positions: [],
  shirtNumber: "",
  statuses: [],
};

const financeFilters: FinanceFilters = {
  search: "",
  start: null,
  end: null,
  item: "",
  type: null,
  minAmount: null,
  notes: "",
};

const inventoryFilters: InventoryFilters = {
  search: "",
  name: "",
  types: [],
  minQuantity: null,
  notes: "",
};

describe("table text, number, date, and minimum filters", () => {
  it("matches a name or item by case-insensitive substring and ignores a blank query", () => {
    assert.equal(matchesText("Marco Striker", "striker"), true);
    assert.equal(matchesText("Match Balls", "  BALL "), true);
    assert.equal(matchesText("Cones", "ball"), false);
    assert.equal(matchesText("Cones", "   "), true);
  });

  it("matches a shirt number exactly and keeps every row when the field is blank", () => {
    assert.equal(matchesExactNumber(9, ""), true);
    assert.equal(matchesExactNumber(9, "9"), true);
    assert.equal(matchesExactNumber(9, "09"), true);
    assert.equal(matchesExactNumber(null, "9"), false);
    assert.equal(matchesExactNumber(9, "shirt"), false);
  });

  it("keeps an inclusive date range and drops dates outside it", () => {
    assert.equal(matchesDateRange("2026-06-15", null, null), true);
    assert.equal(matchesDateRange("2026-06-15", "2026-06-01", "2026-06-30"), true);
    assert.equal(matchesDateRange("2026-06-01", "2026-06-01", "2026-06-30"), true);
    assert.equal(matchesDateRange("2026-05-31", "2026-06-01", null), false);
    assert.equal(matchesDateRange("2026-07-01", null, "2026-06-30"), false);
    assert.equal(matchesDateRange("soon", "2026-06-01", null), false);
  });

  it("keeps amounts and quantities that are not smaller than the minimum", () => {
    assert.equal(matchesAtLeast(250, null), true);
    assert.equal(matchesAtLeast(250, 0), true);
    assert.equal(matchesAtLeast(250, 250), true);
    assert.equal(matchesAtLeast(249, 250), false);
    assert.equal(matchesAtLeast(Number.NaN, 10), false);
  });

  it("rounds the slider ceiling up to the step without going under the floor", () => {
    assert.equal(sliderCeiling([40, 250], 10, 100), 250);
    assert.equal(sliderCeiling([40], 10, 100), 100);
    assert.equal(sliderCeiling([22], 1, 10), 22);
    assert.equal(sliderCeiling([], 1, 10), 10);
  });
});

describe("table sorting", () => {
  it("sorts text and numbers, and keeps missing values at the end", () => {
    assert.equal(compareSortValues("Ball", "Jersey", "ascending") < 0, true);
    assert.equal(compareSortValues(10, 2, "descending") < 0, true);
    assert.equal(compareSortValues(null, 2, "ascending") > 0, true);
    assert.equal(compareSortValues(null, 2, "descending") > 0, true);
    assert.equal(compareSortValues("Item 2", "Item 10", "ascending") < 0, true);
  });
});

describe("queryRosterRows", () => {
  const players = [
    { id: "b", name: "Bea Keeper", position: "gk", shirtNumber: 1, status: "active", recentAttendance: ["S", "A"] },
    { id: "a", name: "Alex Striker", position: "striker", shirtNumber: 9, status: "injured", recentAttendance: ["S"] },
    { id: "c", name: "Cara Wing", position: "Midfielder", shirtNumber: null, status: "left", recentAttendance: [] },
  ];

  it("searches by player name and filters position, shirt number, and status together", () => {
    const byName = queryRosterRows(players, { ...rosterFilters, search: "striker" }, null);
    assert.deepEqual(byName.map((row) => row.id), ["a"]);

    const forwards = queryRosterRows(players, { ...rosterFilters, positions: ["Forward"] }, null);
    assert.deepEqual(forwards.map((row) => row.id), ["a"]);

    const shirt = queryRosterRows(players, { ...rosterFilters, shirtNumber: "1", statuses: ["active"] }, null);
    assert.deepEqual(shirt.map((row) => row.id), ["b"]);

    const none = queryRosterRows(players, { ...rosterFilters, name: "Alex", search: "Bea" }, null);
    assert.deepEqual(none, []);
  });

  it("defaults to shirt number, then name, and sorts the clicked column", () => {
    assert.deepEqual(
      queryRosterRows(players, rosterFilters, null).map((row) => row.id),
      ["b", "a", "c"],
    );
    const byStatus: ColumnSort = { column: "status", direction: "ascending" };
    assert.deepEqual(
      queryRosterRows(players, rosterFilters, byStatus).map((row) => row.name),
      ["Bea Keeper", "Alex Striker", "Cara Wing"],
    );
    const byAttendance: ColumnSort = { column: "attendance", direction: "descending" };
    assert.deepEqual(
      queryRosterRows(players, rosterFilters, byAttendance).map((row) => row.id),
      ["b", "a", "c"],
    );
  });
});

describe("queryFinanceRows", () => {
  const rows = [
    { id: "old", date: "2026-05-01", item: "Sponsor Grant", type: "income", amount: "1000.00", notes: "Annual kit fund" },
    { id: "new", date: "2026-06-02", item: "Pitch Rental", type: "expense", amount: "250.00", notes: "Evening hire" },
    { id: "mid", date: "2026-06-02", item: "Ball pump", type: "expense", amount: "40.00", notes: "" },
  ];

  it("searches the item and filters date, type, amount, and notes", () => {
    assert.deepEqual(
      queryFinanceRows(rows, { ...financeFilters, search: "pitch" }, null).map((row) => row.id),
      ["new"],
    );
    assert.deepEqual(
      queryFinanceRows(rows, { ...financeFilters, start: "2026-06-01", end: "2026-06-30", type: "expense" }, null).map(
        (row) => row.id,
      ),
      ["new", "mid"],
    );
    assert.deepEqual(
      queryFinanceRows(rows, { ...financeFilters, minAmount: 250, notes: "kit" }, null).map((row) => row.id),
      ["old"],
    );
  });

  it("defaults to the newest date and sorts amount when that column is clicked", () => {
    assert.deepEqual(
      queryFinanceRows(rows, financeFilters, null).map((row) => row.id),
      ["new", "mid", "old"],
    );
    const byAmount: ColumnSort = { column: "amount", direction: "ascending" };
    assert.deepEqual(
      queryFinanceRows(rows, financeFilters, byAmount).map((row) => row.item),
      ["Ball pump", "Pitch Rental", "Sponsor Grant"],
    );
  });
});

describe("queryInventoryRows", () => {
  const items = [
    { id: "kits", item: "Home Kits", type: "Jersey", quantity: 22, notes: "Sizes S to XL" },
    { id: "balls", item: "Match Balls", type: "Ball", quantity: 10, notes: "Size 5" },
    { id: "cones", item: "Training Cones", type: "Training", quantity: 4, notes: "" },
  ];

  it("searches the item name and filters type, quantity, and notes", () => {
    assert.deepEqual(
      queryInventoryRows(items, { ...inventoryFilters, search: "ball" }, null).map((row) => row.id),
      ["balls"],
    );
    assert.deepEqual(
      queryInventoryRows(items, { ...inventoryFilters, types: ["Jersey", "Ball"], minQuantity: 12 }, null).map(
        (row) => row.id,
      ),
      ["kits"],
    );
    assert.deepEqual(
      queryInventoryRows(items, { ...inventoryFilters, name: "cones", notes: "size" }, null),
      [],
    );
  });

  it("keeps the loaded order until a column is sorted", () => {
    assert.deepEqual(
      queryInventoryRows(items, inventoryFilters, null).map((row) => row.id),
      ["kits", "balls", "cones"],
    );
    const byQuantity: ColumnSort = { column: "quantity", direction: "ascending" };
    assert.deepEqual(
      queryInventoryRows(items, inventoryFilters, byQuantity).map((row) => row.item),
      ["Training Cones", "Match Balls", "Home Kits"],
    );
  });
});
