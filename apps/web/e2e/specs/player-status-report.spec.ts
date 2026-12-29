import { injuryStatusMessage, leaveStatusMessage, formatDayMonth } from "@myclub/shared";
import { AuthPage } from "../pages/AuthPage";
import { ShellPage } from "../pages/ShellPage";
import { uniqueEmail } from "../fixtures/api";
import { expect, test } from "../fixtures/test";

function isoDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function addDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

function dayLabel(date: Date) {
  const month = date.toLocaleDateString("en-GB", { month: "long" });
  return new RegExp(`${month} ${date.getDate()},`);
}

async function pickCalendarDay(
  page: import("@playwright/test").Page,
  gridName: string,
  date: Date,
) {
  const grid = page.getByRole("grid", { name: gridName });
  const label = dayLabel(date);
  if (!(await grid.getByRole("button", { name: label }).first().isVisible().catch(() => false))) {
    await page.locator("[data-slot='calendar-nav-button'][slot='next']").click();
  }
  await grid.getByRole("button", { name: label }).click();
}

test.describe("Player status reports", () => {
  test("reports update the roster and toast the manager on the next login", async ({ page, api }) => {
    test.setTimeout(90_000);
    const mgr = await api.bootstrapManagerClub("status");
    const playerName = "Sam Status";
    const { player } = await api.createPlayer(mgr.token, mgr.clubId, {
      name: playerName,
      position: "Forward",
      shirtNumber: 9,
      status: "active",
    });
    const email = uniqueEmail("statusplayer");
    const password = "Password123!";
    await api.createPlayerAccount(mgr.token, mgr.clubId, player.id, { email, password });

    const injuryReturn = addDays(7);
    const leaveStart = addDays(0);
    const leaveEnd = addDays(2);

    const auth = new AuthPage(page);
    const shell = new ShellPage(page);
    await auth.gotoLogin();
    await auth.login(email, password);
    await expect(page).toHaveURL(/\/play/);
    await expect(page.getByTestId("update-status")).toBeVisible();
    await expect(page.getByTestId("theme-toggle")).toHaveCount(0);

    await page.getByTestId("update-status").hover();
    await expect(page.getByRole("tooltip")).toContainText("Update Status");

    await page.getByTestId("update-status").click();
    await page.getByRole("menuitem", { name: "Injury Update" }).click();
    const injury = page.getByRole("dialog", { name: "Injury Update" });
    await injury.getByLabel("Injured Area").fill("Ankle");
    await injury.getByLabel("Remarks").fill("Twisted in training");
    await injury.locator("[data-slot='date-picker-trigger']").click();
    await pickCalendarDay(page, "Expected Return Date", injuryReturn);
    await injury.getByRole("button", { name: "Submit" }).click();
    await expect(injury).toBeHidden();

    await shell.signOut();
    await auth.login(mgr.email, mgr.password);
    await expect(page).toHaveURL(/\/dashboard/);
    const injuryMessage = injuryStatusMessage(playerName, "Ankle", isoDate(injuryReturn));
    await expect(page.getByText(injuryMessage)).toBeVisible();
    await expect(page.getByText("Twisted in training")).toBeVisible();
    await expect(page.getByText(injuryMessage)).toBeHidden({ timeout: 12_000 });

    await page.goto(`/roster/${player.id}`);
    await expect(page.getByText("Injured", { exact: true })).toBeVisible();
    await expect(page.getByText("Expected return date")).toBeVisible();
    await expect(page.getByText(formatDayMonth(isoDate(injuryReturn)))).toBeVisible();

    await shell.signOut();
    await auth.login(mgr.email, mgr.password);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(injuryMessage)).toHaveCount(0);

    await shell.signOut();
    await auth.login(email, password);
    await expect(page).toHaveURL(/\/play/);
    await page.getByTestId("update-status").click();
    await page.getByRole("menuitem", { name: "Request on Leave" }).click();
    const leave = page.getByRole("dialog", { name: "Request on Leave" });
    await leave.locator("[data-slot='date-range-picker-trigger']").click();
    await pickCalendarDay(page, "Leave Period", leaveStart);
    await pickCalendarDay(page, "Leave Period", leaveEnd);
    await leave.getByLabel("Reason of Leave").fill("Family trip");
    await leave.getByRole("button", { name: "Submit" }).click();
    await expect(leave).toBeHidden();

    await shell.signOut();
    await auth.login(mgr.email, mgr.password);
    const leaveMessage = leaveStatusMessage(playerName, isoDate(leaveStart), isoDate(leaveEnd));
    await expect(page.getByText(leaveMessage)).toBeVisible();
    await expect(page.getByText(injuryMessage)).toHaveCount(0);

    await page.goto(`/roster/${player.id}`);
    await expect(page.getByText("On Leave", { exact: true })).toBeVisible();
    await expect(page.getByText(formatDayMonth(isoDate(leaveStart)))).toBeVisible();
    await expect(page.getByText(formatDayMonth(isoDate(leaveEnd)))).toBeVisible();
    await expect(page.getByText("Expected return date")).toHaveCount(0);
  });
});
