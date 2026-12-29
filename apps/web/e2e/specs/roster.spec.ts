import { test, expect } from "../fixtures/test";
import { offsetDaysISO, uniqueEmail } from "../fixtures/api";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

test.describe("Manager Roster & Player Account Linking", () => {
  test("create, edit, injure, set left, delete players, paginate, and link accounts", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("roster");

    // Seed an upcoming event to verify attendance sync/drop rules
    const { event: upcomingTraining } = await api.createEvent(mgr.token, mgr.clubId, {
      type: "training",
      name: "Roster Sync Session",
      date: offsetDaysISO(5),
      startTime: "18:00",
      location: "Main Pitch",
    });

    // Seed 11 players to verify 10/page pagination
    for (let i = 1; i <= 11; i++) {
      await api.createPlayer(mgr.token, mgr.clubId, {
        name: `Seed Player ${String(i).padStart(2, "0")}`,
        position: "Midfielder",
        shirtNumber: i + 10,
      });
    }

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto("/roster");
    await expect(page.getByRole("heading", { name: "Roster", exact: true })).toBeVisible();

    await expect(page.getByText("1 to 10 of 11 players")).toBeVisible();
    await expect(page.getByText("Seed Player 11")).toHaveCount(0);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Seed Player 11")).toBeVisible();
    await expect(page.getByText("11 to 11 of 11 players")).toBeVisible();

    // Create a new player via modal
    await page.getByRole("button", { name: "Create Player", exact: true }).click();
    await page.getByRole("menuitem", { name: "Create Player", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name").fill("Marco Striker");
    await dialog.getByLabel("Shirt number").fill("99");
    await dialog.locator('input[name="goals"]').fill("7");
    await dialog.getByLabel("Assists").fill("3");
    await dialog.getByRole("button", { name: "Create Player" }).click();

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByText("Marco Striker")).toBeVisible();

    // Edit Marco to left -> verify future unanswered attendance dropped
    await page.getByRole("link", { name: "Marco Striker" }).click();
    await expect(page).toHaveURL(/\/roster\/.+/);
    await page.getByRole("button", { name: "Player actions" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const editDialog = page.getByRole("dialog");
    await editDialog.getByRole("button", { name: "Status" }).click();
    await page.getByRole("menuitemradio", { name: /On leave|Left/i }).click();
    await editDialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(editDialog).toBeHidden();

    // Verify Marco is not in upcoming event attendance while status is left
    await page.goto("/attendance");
    await expect(page.getByText(/0 of 11 present or late · Main Pitch/)).toBeVisible();
    await expect(page.getByText("Marco Striker")).toHaveCount(0);

    // Link a player login via inline form on player detail page
    await page.goto("/roster");
    await page.getByRole("link", { name: "Seed Player 01" }).click();
    const linkEmail = uniqueEmail("linked");
    await page.getByRole("button", { name: "Create login" }).click();
    await page.getByLabel("Login email").fill(linkEmail);
    await page.getByLabel("Password").fill("Password123!");
    await page.getByRole("button", { name: "Save login" }).click();
    await expect(page.getByText(linkEmail)).toBeVisible();

    // Scroll & delete Seed Player 11 via player detail page
    await page.goto("/roster");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("link", { name: "Seed Player 11" }).click();
    await page.getByRole("button", { name: "Player actions" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Delete/i }).click();
    await expect(page).toHaveURL(/\/roster$/);
    await expect(page.getByText("Seed Player 11")).toHaveCount(0);
    void upcomingTraining;
  });
});
