import { test, expect } from "../fixtures/test";
import { offsetDaysISO } from "../fixtures/api";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

test.describe("Events page adjustments & loading skeletons", () => {
  test("calendar shows current month only, date & event details beside right, and Next Activity centered", async ({
    page,
    api,
  }) => {
    const mgr = await api.bootstrapManagerClub("evskel");
    await api.createEvent(mgr.token, mgr.clubId, {
      type: "training",
      name: "Evening Session",
      date: offsetDaysISO(1),
      startTime: "19:00",
      location: "Main Pitch",
    });

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/calendar");
    await expect(page.getByRole("heading", { name: "Incoming Events" })).toBeVisible();

    const calendar = page.locator(".club-calendar");
    await expect(calendar).toBeVisible();
    await expect(calendar.locator("table")).toHaveCount(1);

    const nextActivity = page.getByRole("button", { name: "Next Activity" });
    await expect(nextActivity).toBeVisible();

    const details = page.locator(".calendar-details");
    await expect(details).toBeVisible();

    const calendarBox = await calendar.boundingBox();
    const detailsBox = await details.boundingBox();
    const nextBtnBox = await nextActivity.boundingBox();

    expect(calendarBox).not.toBeNull();
    expect(detailsBox).not.toBeNull();
    expect(nextBtnBox).not.toBeNull();

    if (calendarBox && detailsBox && nextBtnBox) {
      // Details section stays beside the right of the calendar on the same row.
      expect(detailsBox.x).toBeGreaterThanOrEqual(calendarBox.x + calendarBox.width);
      expect(Math.abs(detailsBox.y - calendarBox.y)).toBeLessThan(40);

      // Next Activity button stays centered under the calendar.
      const calendarCenter = calendarBox.x + calendarBox.width / 2;
      const buttonCenter = nextBtnBox.x + nextBtnBox.width / 2;
      expect(Math.abs(buttonCenter - calendarCenter)).toBeLessThanOrEqual(4);
    }

    await nextActivity.click();
    await expect(page.getByText("Evening Session")).toBeVisible();
  });

  test("shows single-shimmer Skeletons while loading roster, finance, and calendar pages", async ({
    page,
    api,
  }) => {
    const mgr = await api.bootstrapManagerClub("skel");
    await api.createPlayer(mgr.token, mgr.clubId, {
      name: "Alex Striker",
      position: "Forward",
      shirtNumber: 9,
    });

    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, mgr.token, mgr.clubId],
    );

    // 1. Roster: delay players response to verify TableSkeleton with single shimmer
    let releasePlayers!: () => void;
    const playersGate = new Promise<void>((resolve) => {
      releasePlayers = resolve;
    });
    await page.route("**/clubs/*/players", async (route) => {
      if (route.request().method() === "GET") {
        await playersGate;
      }
      await route.continue();
    });

    await page.goto("/roster");
    const rosterSkeleton = page.getByTestId("table-skeleton");
    await expect(rosterSkeleton).toBeVisible();
    await expect(rosterSkeleton).toHaveClass(/skeleton--shimmer/);
    await expect(rosterSkeleton.locator(".skeleton").first()).toBeVisible();

    releasePlayers();
    await expect(rosterSkeleton).toBeHidden();
    await expect(page.getByText("Alex Striker")).toBeVisible();

    // 2. Finance: delay transactions response to verify FinanceOverviewSkeleton & TableSkeleton
    let releaseTx!: () => void;
    const txGate = new Promise<void>((resolve) => {
      releaseTx = resolve;
    });
    await page.route("**/clubs/*/transactions", async (route) => {
      if (route.request().method() === "GET") {
        await txGate;
      }
      await route.continue();
    });

    await page.goto("/finance");
    const financeOverviewSkeleton = page.getByTestId("finance-overview-skeleton");
    const financeTableSkeleton = page.getByTestId("table-skeleton");
    await expect(financeOverviewSkeleton).toBeVisible();
    await expect(financeOverviewSkeleton).toHaveClass(/skeleton--shimmer/);
    await expect(financeTableSkeleton).toBeVisible();
    await expect(financeTableSkeleton).toHaveClass(/skeleton--shimmer/);

    releaseTx();
    await expect(financeTableSkeleton).toBeHidden();
    await expect(page.getByTestId("balance-value")).toBeVisible();

    // 3. Calendar: delay events response to verify CalendarSkeleton
    let releaseEvents!: () => void;
    const eventsGate = new Promise<void>((resolve) => {
      releaseEvents = resolve;
    });
    await page.route("**/clubs/*/events*", async (route) => {
      if (route.request().method() === "GET") {
        await eventsGate;
      }
      await route.continue();
    });

    await page.goto("/calendar");
    const calendarSkeleton = page.getByTestId("calendar-skeleton");
    await expect(calendarSkeleton).toBeVisible();
    await expect(calendarSkeleton).toHaveClass(/skeleton--shimmer/);

    releaseEvents();
    await expect(calendarSkeleton).toBeHidden();
    await expect(page.locator(".club-calendar")).toBeVisible();
  });
});
