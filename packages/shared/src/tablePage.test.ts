import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tablePageNumbers, tablePageSlice, tablePageSummary } from "./tablePage.ts";

describe("table page slice", () => {
  const items = Array.from({ length: 24 }, (_, index) => index + 1);

  it("returns ten rows per page with start and end counts", () => {
    assert.deepEqual(tablePageSlice(items, 1), {
      page: 1,
      totalPages: 3,
      total: 24,
      start: 1,
      end: 10,
      rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    });
    assert.deepEqual(tablePageSlice(items, 3).rows, [21, 22, 23, 24]);
    assert.equal(tablePageSlice(items, 3).start, 21);
    assert.equal(tablePageSlice(items, 3).end, 24);
  });

  it("clamps an out-of-range page and reports an empty table", () => {
    assert.equal(tablePageSlice(items, 9).page, 3);
    assert.deepEqual(tablePageSlice([], 1), {
      page: 1,
      totalPages: 1,
      total: 0,
      start: 0,
      end: 0,
      rows: [],
    });
  });

  it("formats the lower-left summary with the record noun", () => {
    assert.equal(tablePageSummary(1, 10, 24, "players"), "1 to 10 of 24 players");
    assert.equal(tablePageSummary(11, 20, 24, "transactions"), "11 to 20 of 24 transactions");
    assert.equal(tablePageSummary(0, 0, 0, "items"), "0 to 0 of 0 items");
  });

  it("lists every page when there are few pages and inserts ellipsis otherwise", () => {
    assert.deepEqual(tablePageNumbers(1, 3), [1, 2, 3]);
    assert.deepEqual(tablePageNumbers(5, 10), [1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  });
});
