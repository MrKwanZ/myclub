import { test, expect } from "../fixtures/test";

test.describe("Responsive interface", () => {
  test.use({ storageState: "e2e/.auth/manager.json" });

  test("navigation bar height matches across pages and the laptop calendar stays compact", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "Viewports are set inside this test.");

    async function barHeight(width: number, path: string) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const shell = page.locator(".shell[data-compact]");
      await expect(shell).toBeVisible();
      const bar = shell.locator(".mobile-bar, .sidebar");
      await expect(bar).toBeVisible();
      return (await bar.boundingBox())?.height ?? 0;
    }

    for (const width of [900, 700]) {
      const dashboard = await barHeight(width, "/dashboard");
      const roster = await barHeight(width, "/roster");
      expect(Math.abs(dashboard - roster)).toBeLessThan(2);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/calendar");
    const calendar = page.locator(".club-calendar");
    await expect(calendar).toBeVisible();
    const box = await calendar.boundingBox();
    expect(box && box.width).toBeLessThan(280);
    expect(box && box.height).toBeLessThan(320);
    const details = page.locator(".calendar-details");
    const detailsBox = await details.boundingBox();
    expect(box).not.toBeNull();
    expect(detailsBox).not.toBeNull();
    expect(detailsBox!.x).toBeGreaterThanOrEqual(box!.x + box!.width);
  });

  test("tablet and mobile use the drawer, sheet, form-sized modal, and compact actions", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "Viewports are set inside this test.");

    for (const width of [700, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/dashboard");

      const menu = page.getByTestId("nav-menu");
      const logo = page.getByTestId("club-logo");
      await expect(menu).toBeVisible();
      await expect(logo).toBeVisible();
      await expect(menu).not.toContainText("Dashboard");
      const menuBox = await menu.boundingBox();
      const logoBox = await logo.boundingBox();
      expect(menuBox && logoBox && logoBox.x + logoBox.width < menuBox.x).toBe(true);

      await expect(page.getByRole("navigation", { name: "Club" })).toBeHidden();
      await menu.click();
      const drawer = page.getByRole("dialog", { name: "Navigation" });
      await expect(drawer).toBeVisible();
      await expect(page.locator("[data-slot='drawer-content']")).toHaveAttribute("data-placement", "right");
      const drawerBox = await drawer.boundingBox();
      expect(drawerBox && drawerBox.x > 0 && drawerBox.x + drawerBox.width > width - 8).toBe(true);
      const greeting = page.getByTestId("drawer-greeting");
      await expect(greeting).toHaveText(/Good (morning|afternoon|evening), Alex Manager/);
      await expect(greeting).toHaveAttribute("data-slot", "typography");
      const clubNav = drawer.getByRole("navigation", { name: "Club" });
      const accountNav = drawer.getByRole("navigation", { name: "Account" });
      await expect(clubNav.getByRole("button", { name: "Roster" })).toBeVisible();
      await expect(accountNav.getByRole("button", { name: /Sign Out/ })).toBeVisible();
      const rosterBox = await clubNav.getByRole("button", { name: "Roster" }).boundingBox();
      const signOutBox = await accountNav.getByRole("button", { name: /Sign Out/ }).boundingBox();
      expect(rosterBox && signOutBox && rosterBox.y < signOutBox.y).toBe(true);
      await expect(drawer.getByTestId("club-logo")).toHaveCount(0);
      await page.getByRole("button", { name: "Close menu" }).click();

      const announce = page.getByRole("button", { name: "New Announcement" });
      await expect(announce).toBeVisible();
      await expect(announce).toHaveClass(/button--secondary/);
      const announceBox = await announce.boundingBox();
      expect(announceBox && announceBox.x > width * 0.7 && announceBox.y > 600).toBe(true);
      await announce.hover();
      await announce.focus();
      await expect(page.getByRole("tooltip")).toContainText("New Announcement");
      await page.mouse.move(0, 0);

      await page.getByRole("button", { name: "Notifications" }).click();
      const sheet = page.getByRole("dialog", { name: "Notifications" });
      await expect(sheet).toBeVisible();
      const handle = sheet.locator("[data-slot='sheet-handle']");
      await expect(handle).toBeVisible();
      const handleBox = await handle.boundingBox();
      expect(handleBox && handleBox.y).toBeGreaterThan(844 * 0.65);
      expect(handleBox && handleBox.y).toBeLessThan(844 * 0.88);
      await page.keyboard.press("Escape");

      await announce.click();
      const modal = page.getByRole("dialog", { name: "New Announcement" });
      await expect(modal).toBeVisible();
      const modalBox = await modal.boundingBox();
      expect(modalBox && modalBox.width).toBeLessThanOrEqual(Math.min(640, width));
      expect(modalBox && modalBox.height).toBeLessThan(700);
      expect(modalBox && modalBox.height).toBeGreaterThan(160);
      const overflow = await page.evaluate(() => {
        const body = getComputedStyle(document.body).overflow;
        const root = getComputedStyle(document.documentElement).overflow;
        return `${body} ${root}`;
      });
      expect(overflow).toMatch(/hidden|clip/);
      await page.keyboard.press("Escape");

      await page.goto("/roster");
      const filter = page.getByRole("button", { name: "Filter" });
      const search = page.getByPlaceholder("Search for player…");
      const searchField = page.locator(".table-search");
      await expect(filter).toBeVisible();
      await expect(search).toBeVisible();
      const filterBox = await filter.boundingBox();
      const searchBox = await searchField.boundingBox();
      expect(filterBox && searchBox && Math.abs(filterBox.y - searchBox.y) < 16).toBe(true);
      expect(filterBox && searchBox && filterBox.x < searchBox.x).toBe(true);
      expect(searchBox && Math.abs(searchBox.width - width * 0.3) < 24).toBe(true);
      await filter.hover();
      await filter.focus();
      await expect(page.getByRole("tooltip")).toContainText("Filter");
      await expect(filter).not.toContainText("Filter");

      const card = page.locator(".card, [data-slot='table']").first();
      if (await card.count()) {
        const cardBox = await card.boundingBox();
        expect(cardBox && cardBox.width).toBeGreaterThan(width * 0.9);
      }
    }
  });
});
