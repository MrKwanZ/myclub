import { test, expect } from "../fixtures/test";
import { ShellPage } from "../pages/ShellPage";
import { offsetDaysISO } from "../fixtures/api";
import { SEED } from "../fixtures/seed";

test.describe("Manager Stats", () => {
  test.use({ storageState: "e2e/.auth/manager.json" });

  test("shows club and player performance from finished matches", async ({ page, api }) => {
    const login = await api.login({ email: SEED.manager.email, password: SEED.manager.password });
    const clubId = login.user.memberships.find((membership) => membership.club.name === SEED.manager.clubName)?.clubId;
    const suffix = Date.now().toString().slice(-4);
    await api.createEvent(login.token, clubId!, {
      type: "match",
      name: `Stats Match ${suffix}`,
      date: offsetDaysISO(-2),
      startTime: "15:00",
      location: "Stats Pitch",
      opponent: `Stats FC ${suffix}`,
      scoreFor: 2,
      scoreAgainst: 1,
    });

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Finance" })).toBeVisible();
    const shell = new ShellPage(page);
    await shell.openMenu();
    await shell.navLink("Stats").scrollIntoViewIfNeeded();
    await expect(shell.navLink("Stats")).toBeVisible();
    await shell.navLink("Stats").click();
    await expect(page).toHaveURL(/\/stats/);
    await expect(page.getByRole("heading", { name: "Club Performance" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Players Performance" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Matches played" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Win Ratio" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Goals Scored" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Goals Conceded" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Average scoring ratio" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Average conceded ratio" })).toBeVisible();
    await expect(page.getByTestId("year-results-chart")).toBeVisible();
  });
});
