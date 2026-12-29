import { test, expect } from "../fixtures/test";
import { ShellPage } from "../pages/ShellPage";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

test.describe("Manager Inventory", () => {
  test("navigate to Inventory, verify table columns, create with modal form, edit, and delete equipment", async ({
    page,
    api,
  }) => {
    const mgr = await api.bootstrapManagerClub("inv");
    await api.createInventoryItem(mgr.token, mgr.clubId, {
      item: "Home Kits",
      type: "Jersey",
      quantity: 22,
      notes: "Sizes S to XL",
    });

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto("/dashboard");
    const shell = new ShellPage(page);
    await shell.openMenu();
    const navLink = page.getByRole("navigation", { name: "Club" }).getByRole("button", { name: "Inventory" });
    await expect(navLink).toBeVisible();
    await expect(navLink.locator("svg")).toBeVisible();
    await navLink.click();

    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();

    // New Equipment button in upper right
    const newBtn = page.locator(".page-actions").getByRole("button", { name: "New Equipment" });
    await expect(newBtn).toBeVisible();

    // Table headers and existing row
    const table = page.getByRole("grid", { name: "Inventory" });
    await expect(table.getByRole("columnheader", { name: "Item" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Type" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Quantity" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Notes" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Actions" })).toBeVisible();

    const homeKitRow = page.getByRole("row", { name: /Home Kits/ });
    await expect(homeKitRow).toContainText("Jersey");
    await expect(homeKitRow).toContainText("22");
    await expect(homeKitRow).toContainText("Sizes S to XL");

    // Open New Equipment modal and verify form fields and dropdown options
    await newBtn.click();
    await page.getByRole("menuitem", { name: "New Equipment", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "New Equipment" })).toBeVisible();
    await dialog.getByLabel("Item").fill("Match Balls");

    await dialog.getByRole("button", { name: "Type" }).click();
    for (const option of ["Ball", "Jersey", "Training", "Photography", "Medical"]) {
      await expect(page.getByRole("menuitemradio", { name: option })).toBeVisible();
    }
    await page.getByRole("menuitemradio", { name: "Ball" }).click();

    await dialog.getByRole("textbox", { name: /Quantity/ }).fill("10");
    // Leave Notes blank
    await dialog.getByRole("button", { name: "Add Equipment" }).click();
    await expect(dialog).toBeHidden();

    const ballsRow = page.getByRole("row", { name: /Match Balls/ });
    await expect(ballsRow).toContainText("Ball");
    await expect(ballsRow).toContainText("10");
    await expect(ballsRow.getByRole("gridcell").nth(3)).toHaveText("");

    // Edit Match Balls
    await page.getByRole("button", { name: "Actions for Match Balls" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const editDialog = page.getByRole("dialog");
    await expect(editDialog.getByRole("heading", { name: "Edit Equipment" })).toBeVisible();
    await editDialog.getByRole("textbox", { name: /Quantity/ }).fill("15");
    await editDialog.getByLabel("Notes").fill("Size 5 FIFA Pro");
    await editDialog.getByRole("button", { name: "Save" }).click();
    await expect(editDialog).toBeHidden();

    const updatedRow = page.getByRole("row", { name: /Match Balls/ });
    await expect(updatedRow).toContainText("15");
    await expect(updatedRow).toContainText("Size 5 FIFA Pro");

    // Delete Match Balls
    await page.getByRole("button", { name: "Actions for Match Balls" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Match Balls")).toHaveCount(0);
  });

  test("shows empty state when club has no equipment", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("invempty");
    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto("/inventory");
    await expect(page.getByText("No equipment yet.")).toBeVisible();
  });
});
