import { test, expect } from "../fixtures/test";
import { offsetDaysISO } from "../fixtures/api";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

test.describe("Edit event form score fields", () => {
  test("past match edit form shows and saves both score fields; future match disables them", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("evscore");
    const pastDate = offsetDaysISO(-2);
    await api.createEvent(mgr.token, mgr.clubId, {
      type: "match",
      name: "Derby Clash",
      date: pastDate,
      startTime: "14:00",
      location: "Stadium",
      opponent: "United FC",
    });
    await api.createEvent(mgr.token, mgr.clubId, {
      type: "training",
      name: "Drills",
      date: pastDate,
      startTime: "10:00",
      location: "Track",
    });

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto(`/calendar?date=${pastDate}`);

    // Training has no score fields.
    const training = page.locator("article").filter({ hasText: "Drills" });
    await training.getByRole("button", { name: "Edit" }).click();
    const trainingDialog = page.getByRole("dialog");
    await expect(trainingDialog.getByLabel("Our score")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(trainingDialog).toBeHidden();

    // Match shows both score fields and saves them.
    const match = page.locator("article").filter({ hasText: "Derby Clash" });
    await match.getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Our score")).toBeVisible();
    await expect(dialog.getByLabel("Their score")).toBeVisible();
    await dialog.getByLabel("Our score").fill("3");
    await dialog.getByLabel("Their score").fill("1");
    await dialog.getByRole("button", { name: "Save Event" }).click();
    await expect(dialog).toBeHidden();
    await expect(match.locator(".score-win").first()).toHaveText("3–1");

    // Reopening shows saved values.
    await match.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByRole("dialog").getByLabel("Our score")).toHaveValue("3");
    await expect(page.getByRole("dialog").getByLabel("Their score")).toHaveValue("1");
  });

  test("future match edit form disables score fields", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("evscore2");
    const futureDate = offsetDaysISO(5);
    await api.createEvent(mgr.token, mgr.clubId, {
      type: "match",
      name: "Next Cup",
      date: futureDate,
      startTime: "16:00",
      location: "Away",
      opponent: "Athletic",
    });
    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.goto(`/calendar?date=${futureDate}`);
    await page.locator("article").filter({ hasText: "Next Cup" }).getByRole("button", { name: "Edit" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Our score")).toBeDisabled();
    await expect(dialog.getByLabel("Their score")).toBeDisabled();
  });
});
