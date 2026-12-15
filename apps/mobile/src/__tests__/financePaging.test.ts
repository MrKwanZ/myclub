import { initialTransactionCount, loadMoreTransactions, shouldLoadMoreTransactions } from "../screens/financePaging";

describe("finance transaction paging", () => {
  it("starts with the first 7 rows and then the next 7", () => {
    expect(initialTransactionCount(10)).toBe(7);
    expect(initialTransactionCount(3)).toBe(3);
    expect(loadMoreTransactions(7, 10)).toBe(10);
    expect(loadMoreTransactions(10, 10)).toBe(10);
    expect(loadMoreTransactions(7, 20)).toBe(14);
  });

  it("loads more only when the scroll position reaches the bottom", () => {
    expect(shouldLoadMoreTransactions(360, 400, 800)).toBe(true);
    expect(shouldLoadMoreTransactions(0, 400, 800)).toBe(false);
    expect(shouldLoadMoreTransactions(0, 0, 800)).toBe(false);
  });
});
