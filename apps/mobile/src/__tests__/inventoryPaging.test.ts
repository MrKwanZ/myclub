import { initialInventoryCount, loadMoreInventory, shouldLoadMoreInventory } from "../screens/inventoryPaging";

describe("inventory paging", () => {
  it("starts with the first 10 rows and then the next 10", () => {
    expect(initialInventoryCount(15)).toBe(10);
    expect(initialInventoryCount(4)).toBe(4);
    expect(loadMoreInventory(10, 15)).toBe(15);
    expect(loadMoreInventory(15, 15)).toBe(15);
    expect(loadMoreInventory(10, 24)).toBe(20);
  });

  it("loads more only when the scroll position reaches the bottom", () => {
    expect(shouldLoadMoreInventory(360, 400, 800)).toBe(true);
    expect(shouldLoadMoreInventory(0, 400, 800)).toBe(false);
    expect(shouldLoadMoreInventory(0, 0, 800)).toBe(false);
  });
});
