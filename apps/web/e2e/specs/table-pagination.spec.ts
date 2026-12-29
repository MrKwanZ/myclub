import { test, expect } from "../fixtures/test";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

test.describe("Table pagination", () => {
  test("pages finance transactions and inventory items ten at a time", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("pager");
    for (let i = 1; i <= 11; i++) {
      await api.createTransaction(mgr.token, mgr.clubId, {
        type: "income",
        amount: 10 * i,
        date: `2026-01-${String(i).padStart(2, "0")}`,
        item: `Pager Tx ${String(i).padStart(2, "0")}`,
      });
      await api.createInventoryItem(mgr.token, mgr.clubId, {
        item: `Pager Item ${String(i).padStart(2, "0")}`,
        type: "Ball",
        quantity: i,
        notes: "",
      });
    }

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto("/finance");
    await expect(page.getByText("1 to 10 of 11 transactions")).toBeVisible();
    await expect(page.getByText("Pager Tx 01")).toHaveCount(0);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Pager Tx 01")).toBeVisible();
    await expect(page.getByText("11 to 11 of 11 transactions")).toBeVisible();

    await page.goto("/inventory");
    await expect(page.getByText("1 to 10 of 11 items")).toBeVisible();
    await expect(page.getByRole("grid", { name: "Inventory" }).getByRole("row")).toHaveCount(11);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("11 to 11 of 11 items")).toBeVisible();
    await expect(page.getByRole("grid", { name: "Inventory" }).getByRole("row")).toHaveCount(2);
  });
});
