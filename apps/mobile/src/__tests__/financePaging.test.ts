import { tablePageSlice, tablePageSummary } from "@myclub/shared";

describe("finance table paging", () => {
  const items = Array.from({ length: 12 }, (_, index) => `Item ${index + 1}`);

  it("shows ten transactions per page with a start-to-end summary", () => {
    const first = tablePageSlice(items, 1);
    expect(first.rows).toHaveLength(10);
    expect(tablePageSummary(first.start, first.end, first.total, "transactions")).toBe(
      "1 to 10 of 12 transactions",
    );
    const second = tablePageSlice(items, 2);
    expect(second.rows).toEqual(["Item 11", "Item 12"]);
    expect(tablePageSummary(second.start, second.end, second.total, "transactions")).toBe(
      "11 to 12 of 12 transactions",
    );
  });
});
