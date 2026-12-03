import { test, expect } from "../fixtures/test";
import { ShellPage } from "../pages/ShellPage";
import { localISODate } from "@myclub/shared";
import { offsetDaysISO, uniqueEmail } from "../fixtures/api";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";

test.describe("Player dedicated dashboard", () => {
  test("displays Fixtures (incoming match/training + 5 past results) and My Club Data without tabs", async ({
    page,
    api,
  }) => {
    const mgr = await api.bootstrapManagerClub("pdash");
    // Set club attendance requirement to 80% so the player's lower attendance rate turns red
    await api.updateClub(mgr.token, mgr.clubId, {
      attendanceAlertEnabled: true,
      attendanceAlertPercent: 80,
    });

    const { player } = await api.createPlayer(mgr.token, mgr.clubId, {
      name: "Riley Dash",
      position: "Goalkeeper",
      shirtNumber: 1,
      status: "active",
      goals: 2,
      assists: 4,
      saves: 15,
    });
    const email = uniqueEmail("riley");
    const password = "Password123!";
    await api.createPlayerAccount(mgr.token, mgr.clubId, player.id, { email, password });

    // Non-match event (training) -> keeps current card format
    await api.createEvent(mgr.token, mgr.clubId, {
      type: "training",
      name: "Next Training",
      date: offsetDaysISO(2),
      startTime: "19:00",
      location: "Pitch A",
    });

    // Incoming match > 12h away -> RSVP enabled
    await api.createEvent(mgr.token, mgr.clubId, {
      type: "match",
      name: "Sunday Derby",
      date: offsetDaysISO(3),
      startTime: "15:00",
      location: "Main Arena",
      opponent: "Metro FC",
    });

    // Incoming friendly within 12h -> RSVP disabled
    const now = new Date();
    const soon = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const soonTime = `${String(soon.getHours()).padStart(2, "0")}:${String(soon.getMinutes()).padStart(2, "0")}`;
    await api.createEvent(mgr.token, mgr.clubId, {
      type: "friendly",
      name: "Locked Friendly",
      date: localISODate(soon),
      startTime: soonTime,
      location: "Side Pitch",
      opponent: "Quick XI",
    });

    // 6 past matches -> only the 5 most recent should show
    const pastOpponents = [
      { name: "Cup Final", opponent: "Harbor United", days: -5, for: 2, against: 1 },
      { name: "Level Fixture", opponent: "Old Town", days: -10, for: 1, against: 1 },
      { name: "Defeat Fixture", opponent: "Rivals FC", days: -15, for: 0, against: 2 },
      { name: "Match 4", opponent: "North Stars", days: -20, for: 3, against: 0 },
      { name: "Match 5", opponent: "East End", days: -25, for: 2, against: 2 },
      { name: "Oldest Match", opponent: "Hidden Old FC", days: -30, for: 1, against: 0 },
    ];
    for (const m of pastOpponents) {
      await api.createEvent(mgr.token, mgr.clubId, {
        type: "match",
        name: m.name,
        date: offsetDaysISO(m.days),
        startTime: "15:00",
        location: "Stadium",
        opponent: m.opponent,
        scoreFor: m.for,
        scoreAgainst: m.against,
      });
    }

    const login = await api.login({ email, password });
    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, login.token, mgr.clubId],
    );

    await page.goto("/play");
    const shell = new ShellPage(page);
    await shell.expectGreeting(/Good (morning|afternoon|evening), Riley Dash/);

    // Tabs replaced by 2 h2 sections in order
    await expect(page.getByRole("tab")).toHaveCount(0);
    const headings = await page.locator("section.dash-section h2").allTextContents();
    expect(headings).toEqual(["Fixtures", "My Club Data"]);

    // Training card keeps current format and RSVP works
    const training = page.locator(".event-card").filter({ hasText: "Next Training" });
    await expect(training.getByText("Pending Reply")).toHaveCount(0);
    await training.getByRole("button", { name: "RSVP" }).click();
    await expect(page.getByRole("menuitemradio", { name: "Yes" })).toBeVisible();
    await page.keyboard.press("Escape");

    // Match card shows centered name + venue, team vs opponent, and enabled RSVP
    const matchCard = page.locator(".event-card").filter({ hasText: "Sunday Derby" });
    await expect(matchCard.getByText("Main Arena")).toBeVisible();
    await expect(matchCard.getByText("Metro FC")).toBeVisible();
    await expect(matchCard.getByRole("button", { name: "RSVP" })).toBeEnabled();

    // Friendly within 12 hours has disabled RSVP button
    const lockedCard = page.locator(".event-card").filter({ hasText: "Locked Friendly" });
    await expect(lockedCard.getByRole("button", { name: "RSVP" })).toBeDisabled();

    // Past Results transparent card shows 5 most recent results with colored scores
    const pastCard = page.locator(".play-past-card");
    await expect(pastCard.getByRole("heading", { name: "Past Results" })).toBeVisible();
    await expect(pastCard.locator(".play-past-item")).toHaveCount(5);
    await expect(pastCard.getByText("Hidden Old FC")).toHaveCount(0);
    await expect(pastCard.locator(".play-past-item").filter({ hasText: "Harbor United" }).locator(".score-win")).toHaveText("2–1");
    await expect(pastCard.locator(".play-past-item").filter({ hasText: "Old Town" }).locator(".score-win, .score-loss")).toHaveCount(0);
    await expect(pastCard.locator(".play-past-item").filter({ hasText: "Rivals FC" }).locator(".score-loss")).toHaveText("0–2");

    // My Club Data: Attendance (red because < 80%) and Performance (Goals, Assists, Save % for GK)
    const attendance = page.getByTestId("player-attendance-rate");
    await expect(attendance).toHaveClass(/score-loss/);
    await expect(page.getByTestId("player-goals")).toContainText("2");
    await expect(page.getByTestId("player-assists")).toContainText("4");
    await expect(page.getByTestId("player-save-percentage")).toBeVisible();
  });
});
