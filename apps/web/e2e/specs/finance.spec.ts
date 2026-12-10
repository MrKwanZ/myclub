import { test, expect } from "../fixtures/test";
import { offsetDaysISO } from "../fixtures/api";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

test.describe("Manager Finance", () => {
  test("create, edit, delete transactions and verify 3 summary cards + 12-month overview double bar chart", async ({
    page,
    api,
  }) => {
    const mgr = await api.bootstrapManagerClub("fin");
    await api.createTransaction(mgr.token, mgr.clubId, {
      type: "income",
      amount: 1000,
      date: offsetDaysISO(-1),
      item: "Sponsor Grant",
    });

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto("/finance");
    await expect(page.getByRole("heading", { name: "Finance" })).toBeVisible();
    await expect(page.getByTestId("balance-value")).toHaveText("$1,000");
    await expect(page.getByTestId("income-value")).toHaveText("$1,000");
    await expect(page.getByTestId("expense-value")).toHaveText("$0");
    await expect(page.getByRole("heading", { level: 2, name: "Income and Expense Overview" })).toBeVisible();
    await expect(page.getByLabel("Chart legend")).toContainText("Income");
    await expect(page.getByLabel("Chart legend")).toContainText("Expense");
    await expect(page.getByTestId("past-12-months-balance")).toHaveText("$1,000");
    await expect(page.getByText("Past 12 months balance")).toBeVisible();
    await expect(page.getByTestId("income-expense-chart").locator("canvas")).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Sponsor Grant" })).toContainText("$1,000");

    // Add an expense transaction
    await page.getByRole("button", { name: "Create Transaction", exact: true }).click();
    await page.getByRole("menuitem", { name: "Create Transaction", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Calendar Date" })).toBeVisible();
    await dialog.getByLabel("Name").fill("Pitch Rental");
    await dialog.getByRole("button", { name: "Type" }).click();
    await page.getByRole("menuitemradio", { name: "Expense" }).click();
    await dialog.getByRole("textbox", { name: "Amount" }).fill("250");
    await dialog.getByRole("button", { name: "Create Transaction" }).click();
    await expect(dialog).toBeHidden();

    await expect(page.getByText("Pitch Rental")).toBeVisible();
    await expect(page.getByTestId("balance-value")).toHaveText("$750");
    await expect(page.getByTestId("income-value")).toHaveText("$1,000");
    await expect(page.getByTestId("expense-value")).toHaveText("$250");
    await expect(page.getByTestId("past-12-months-balance")).toHaveText("$750");
    await expect(page.getByRole("row").filter({ hasText: "Pitch Rental" })).toContainText("$250");

    await page.getByRole("button", { name: "Actions for Pitch Rental" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const editDialog = page.getByRole("dialog", { name: "Edit Transaction" });
    await expect(editDialog.getByRole("button", { name: "Calendar Date" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(editDialog).toBeHidden();

    // Delete Pitch Rental
    await page.getByRole("button", { name: "Actions for Pitch Rental" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();

    await expect(page.getByText("Pitch Rental")).toHaveCount(0);
    await expect(page.getByTestId("balance-value")).toHaveText("$1,000");
    await expect(page.getByTestId("expense-value")).toHaveText("$0");
    await expect(page.getByTestId("past-12-months-balance")).toHaveText("$1,000");
  });

  test("brackets negative account balance and past 12 months balance", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("finneg");
    await api.createTransaction(mgr.token, mgr.clubId, {
      type: "expense",
      amount: 250,
      date: offsetDaysISO(-1),
      item: "Match Balls",
    });

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto("/finance");
    await expect(page.getByTestId("balance-value")).toHaveText("($250)");
    await expect(page.getByTestId("income-value")).toHaveText("$0");
    await expect(page.getByTestId("expense-value")).toHaveText("$250");
    await expect(page.getByTestId("past-12-months-balance")).toHaveText("($250)");
    await expect(page.getByTestId("income-expense-chart").locator("canvas")).toBeVisible();
  });
});
