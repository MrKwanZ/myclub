import { test, expect } from "../fixtures/test";
import { ShellPage } from "../pages/ShellPage";
import { offsetDaysISO } from "../fixtures/api";
import { SEED } from "../fixtures/seed";

test.describe("Manager Dashboard", () => {
  test.use({ storageState: "e2e/.auth/manager.json" });

  test("reorganized sections display Finance, Fixtures & Results, and Players without tabs", async ({
    page,
    api,
  }) => {
    const login = await api.login({ email: SEED.manager.email, password: SEED.manager.password });
    const clubId = login.user.memberships.find((membership) => membership.club.name === SEED.manager.clubName)?.clubId;
    const suffix = Date.now().toString().slice(-4);
    const title = `Title Fixture ${suffix}`;
    const opponent = `Title FC ${suffix}`;
    await api.createEvent(login.token, clubId!, {
      type: "match",
      name: title,
      date: offsetDaysISO(6),
      startTime: "16:00",
      location: "North Pitch",
      opponent,
    });

    await page.goto("/dashboard");
    const shell = new ShellPage(page);
    await shell.expectGreeting(/Good (morning|afternoon|evening), Alex Manager/);

    // Tabs are replaced by 3 h2 sections in order
    await expect(page.getByRole("tab")).toHaveCount(0);
    const sectionHeadings = await page.locator("section.dash-section h2").allTextContents();
    expect(sectionHeadings).toEqual(["Finance", "Fixtures & Results", "Players"]);

    // Finance section: 3 cards, monthly balance bar chart, and 12-month income/expense line chart
    await expect(page.locator(".dash-figure", { hasText: "$380" })).toBeVisible();
    await expect(page.locator(".dash-figure", { hasText: "$500" })).toBeVisible();
    await expect(page.locator(".dash-figure", { hasText: "$120" })).toBeVisible();
    await expect(page.getByTestId("monthly-balance-chart")).toBeVisible();
    const trend = page.getByTestId("income-expense-trend-chart");
    await expect(trend).toBeVisible();
    await expect(trend.getByRole("list", { name: "Income and expense legend" })).toBeVisible();
    await expect(trend.getByText("Income")).toBeVisible();
    await expect(trend.getByText("Expense")).toBeVisible();
    await expect(trend.locator(".recharts-line-curve")).toHaveCount(2);
    const strokes = await trend.locator(".recharts-line-curve").evaluateAll((paths) =>
      paths.map((path) => path.getAttribute("stroke")),
    );
    expect(strokes).toEqual(["#1aae39", "#793400"]);
    await expect(page.getByRole("grid", { name: "Recent transactions" })).toHaveCount(0);

    // Fixtures & Results section: incoming game shows opponent instead of venue, past results shows 1, Year Results doughnut chart
    await expect(page.getByText("下一場賽事")).toBeVisible();
    const incoming = page.locator(".dash-list li").filter({ hasText: `vs ${opponent}` });
    await expect(incoming).toBeVisible();
    await expect(page.getByText("North Pitch")).toHaveCount(0);

    const pastCard = page.locator("section").filter({ hasText: "Fixtures & Results" }).locator(".dash-list").nth(1);
    await expect(pastCard.locator("li")).toHaveCount(1);
    const past = pastCard.locator("li").filter({ hasText: "League Opener" });
    await expect(past.locator(".score-win")).toHaveText("3–1");
    await expect(past.getByText(/\bwin\b|\bloss\b|\bdraw\b/i)).toHaveCount(0);
    await expect(page.getByText("City Rovers")).toBeVisible();
    const yearResults = page.getByTestId("year-results-chart");
    await expect(yearResults).toBeVisible();
    await expect(yearResults.locator(".recharts-pie-sector path").first()).toBeVisible();
    await expect(yearResults.getByRole("list", { name: "Yearly result legend" })).toBeVisible();
    await expect(yearResults.getByText("Wins")).toBeVisible();
    await expect(yearResults.getByText("Draws")).toBeVisible();
    await expect(yearResults.getByText("Losses")).toBeVisible();
    const pieBox = await yearResults.locator(".year-result-pie").boundingBox();
    expect(pieBox?.height ?? 0).toBeGreaterThan(100);
    await yearResults.locator(".recharts-pie-sector path").first().hover();
    await expect(page.locator(".year-result-tooltip")).toContainText(/win game/);

    // Players section: player count chip next to heading, top scorer/assist/injury cards, and players table
    await expect(page.getByTestId("player-count-chip")).toBeVisible();
    await expect(page.getByText(SEED.player.name).first()).toBeVisible();
    await expect(page.getByText("Leo Keeper").first()).toBeVisible();
    await expect(page.getByText("Shoulder").first()).toBeVisible();
    const playersTable = page.getByRole("grid", { name: "Players" });
    await expect(playersTable).toBeVisible();
    await expect(playersTable.getByText(SEED.player.name)).toBeVisible();
  });
});
