import { test, expect } from "../fixtures/test";
import { ShellPage } from "../pages/ShellPage";
import { offsetDaysISO } from "../fixtures/api";
import { SEED } from "../fixtures/seed";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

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
      date: offsetDaysISO(1),
      startTime: "16:00",
      location: "North Pitch",
      opponent,
    });

    await page.goto("/dashboard");
    const shell = new ShellPage(page);
    await shell.expectGreeting(/Good (morning|afternoon|evening), Alex Manager/);
    await expect(page.getByRole("heading", { name: "Finance" })).toBeVisible();

    // Tabs are replaced by 3 h2 sections in order
    await expect(page.getByRole("tab")).toHaveCount(0);
    const sectionHeadings = await page.locator("section.dash-section h2").allTextContents();
    expect(sectionHeadings).toEqual(["Finance", "Fixtures & Results", "Players"]);

    // Finance summaries and aligned charts
    await expect(page.locator(".dash-figure", { hasText: "$380" })).toBeVisible();
    await expect(page.locator(".dash-figure", { hasText: "$500" })).toBeVisible();
    await expect(page.locator(".dash-figure", { hasText: "$120" })).toBeVisible();
    await expect(page.getByTestId("monthly-balance-chart")).toBeVisible();
    const trend = page.getByTestId("income-expense-trend-chart");
    await expect(trend).toBeVisible();
    await expect(trend.getByRole("list", { name: "Income and expense legend" })).toBeVisible();
    await expect(trend.getByText("Income")).toBeVisible();
    await expect(trend.getByText("Expense")).toBeVisible();
    const balance = page.getByTestId("monthly-balance-chart");
    await expect(balance.locator(".recharts-line-dot").first()).toBeVisible();
    const currentMonth = new Date().toLocaleDateString("en-US", { month: "short" });
    await expect(balance.locator(".recharts-xAxis-tick-labels").getByText(currentMonth, { exact: true })).toBeVisible();
    await expect(trend.locator(".recharts-bar-rectangles")).toHaveCount(2);
    await expect(trend.locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value")).toHaveCount(6);
    for (const chart of [balance, trend]) {
      await expect(chart.locator(".recharts-cartesian-grid")).toBeVisible();
      for (const tick of await chart.locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value").all()) {
        await expect(tick).toHaveText(/^[A-Z][a-z]{2}$/);
      }
      const plot = (await chart.locator(".dash-finance-plot").boundingBox())!;
      const legend = (await chart.getByRole("list").boundingBox())!;
      expect(legend.y).toBeGreaterThanOrEqual(plot.y + plot.height - 1);
      for (const tick of await chart.locator(".recharts-cartesian-axis-tick-value").all()) {
        const box = (await tick.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(plot.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(plot.x + plot.width + 1);
      }
    }
    const sizes = await page.locator(".dash-finance-split > .card").evaluateAll(cards =>
      cards.map(card => [card.clientWidth, card.clientHeight]));
    expect(sizes).toHaveLength(2);
    expect(sizes[0]).toEqual(sizes[1]);
    await expect(page.getByRole("grid", { name: "Recent transactions" })).toHaveCount(0);

    await expect(page.getByTestId("manager-next-match")).toContainText("North Pitch");
    await expect(page.getByTestId("manager-next-match").locator(".play-match-versus")).toBeVisible();
    const past = page.getByTestId("manager-past-results").locator(".play-past-item");
    await expect(past.first()).toBeVisible();
    expect(await past.count()).toBeLessThanOrEqual(5);
    await expect(page.getByTestId("manager-past-results")).not.toContainText("Home Ground");
    const score = past.first().locator(".play-past-score");
    await expect(score).toBeVisible();
    await expect(score).toHaveCSS("white-space", "nowrap");
    await expect(page.getByText("Yearly Result")).toHaveCount(0);
    await expect(page.getByTestId("year-results-chart")).toHaveCount(0);

    // Players section: player count chip next to heading, top scorer/assist/injury cards, and players table
    await expect(page.getByTestId("player-count-chip")).toBeVisible();
    await expect(page.getByText(SEED.player.name).first()).toBeVisible();
    await expect(page.getByText("Leo Keeper").first()).toBeVisible();
    await expect(page.getByText("Shoulder").first()).toBeVisible();
    const playersTable = page.getByRole("grid", { name: "Players" });
    await expect(playersTable).toBeVisible();
    await expect(playersTable.getByText(SEED.player.name)).toBeVisible();
    expect(await page.getByTestId("dashboard-player-row").count()).toBeLessThanOrEqual(10);
  });

  test("requests ten players per scroll and stops at the final page", async ({ page }) => {
    const offsets: number[] = [];
    await page.route("**/dashboard/players?*", async route => {
      const params = new URL(route.request().url()).searchParams;
      expect(params.get("limit")).toBe("10");
      const offset = Number(params.get("offset"));
      offsets.push(offset);
      const players = Array.from({ length: offset === 20 ? 3 : 10 }, (_, i) => ({
        id: String(offset + i), name: `Player ${offset + i}`, status: "active",
      }));
      await route.fulfill({ json: { players, hasMore: offset < 20 } });
    });
    await page.goto("/dashboard");
    const scroll = page.getByTestId("dashboard-players-scroll");
    const rows = page.getByTestId("dashboard-player-row");
    await expect(rows).toHaveCount(10);
    for (const count of [20, 23, 23]) {
      await scroll.evaluate(el => el.scrollTop = el.scrollHeight);
      await expect(rows).toHaveCount(count);
    }
    expect(offsets).toEqual([0, 10, 20]);
  });

  test("monthly balance chart includes the current month when it has no transactions", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("balmonth");
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    const date = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, "0")}-10`;
    await api.createTransaction(mgr.token, mgr.clubId, {
      type: "income",
      amount: 250,
      date,
      item: "Last Month Dues",
    });
    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );
    await page.goto("/dashboard");
    const currentMonth = new Date().toLocaleDateString("en-US", { month: "short" });
    const previousMonth = lastMonth.toLocaleDateString("en-US", { month: "short" });
    const chart = page.getByTestId("monthly-balance-chart");
    await expect(chart.locator(".recharts-xAxis-tick-labels").getByText(previousMonth, { exact: true })).toBeVisible();
    await expect(chart.locator(".recharts-xAxis-tick-labels").getByText(currentMonth, { exact: true })).toBeVisible();
  });
});
