import { tablePageSlice, tablePageSummary } from "@myclub/shared";

describe("inventory table paging", () => {
  const items = Array.from({ length: 15 }, (_, index) => `Item ${index + 1}`);

  it("shows ten items per page with a start-to-end summary", () => {
    const first = tablePageSlice(items, 1);
    expect(first.rows).toHaveLength(10);
    expect(tablePageSummary(first.start, first.end, first.total, "items")).toBe("1 to 10 of 15 items");
    const second = tablePageSlice(items, 2);
    expect(second.rows).toEqual(["Item 11", "Item 12", "Item 13", "Item 14", "Item 15"]);
    expect(tablePageSummary(second.start, second.end, second.total, "items")).toBe("11 to 15 of 15 items");
  });
});
