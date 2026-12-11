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

  test("tablet and mobile use the drawer, sheet, centered modal, and compact chrome", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-desktop", "Viewports are set inside this test.");

    for (const width of [700, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/dashboard");

      const menu = page.getByTestId("nav-menu");
      await expect(menu).toBeVisible();
      await expect(menu).toHaveClass(/button--ghost/);
      await expect(page.getByTestId("club-logo")).toHaveCount(0);
      const greeting = page.getByTestId("mobile-greeting");
      await expect(greeting).toHaveText(/Good (morning|afternoon|evening), Alex Manager/);
      const headerBell = page.locator(".mobile-bar [data-testid='notification-centre']");
      const truncation = await greeting.evaluate((node) => {
        const el = node as HTMLElement;
        el.textContent = `Good afternoon, ${"Alexandra Manager ".repeat(8)}`;
        const overflow = getComputedStyle(el).textOverflow;
        return {
          overflow,
          clipped: el.scrollWidth > el.clientWidth,
        };
      });
      expect(truncation.overflow).toBe("ellipsis");
      if (width <= 390) {
        expect(truncation.clipped).toBe(true);
      }
      const menuBox = await menu.boundingBox();
      const greetingBox = await greeting.boundingBox();
      const bellBox = await headerBell.boundingBox();
      expect(menuBox && greetingBox && menuBox.x < greetingBox.x).toBe(true);
      expect(menuBox && bellBox && bellBox.x > menuBox.x).toBe(true);

      const mobileBar = page.getByTestId("mobile-bar");
      await expect(mobileBar).toHaveAttribute("data-scrolled", "false");
      await page.evaluate(() => window.scrollTo(0, 120));
      await expect(mobileBar).toHaveAttribute("data-scrolled", "true");
      await expect(mobileBar).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(mobileBar).not.toHaveCSS("box-shadow", "none");
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(mobileBar).toHaveAttribute("data-scrolled", "false");
      await expect(mobileBar).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

      await expect(page.getByRole("navigation", { name: "Club" })).toBeHidden();

      await menu.click();
      const drawer = page.getByRole("dialog", { name: "Navigation" });
      await expect(drawer).toBeVisible();
      await expect(drawer.getByTestId("club-logo")).toBeVisible();
      await expect(page.locator("[data-slot='drawer-content']")).toHaveAttribute("data-placement", "left");
      const drawerBox = await drawer.boundingBox();
      expect(drawerBox && drawerBox.x).toBeLessThan(16);
      const clubNav = drawer.getByRole("navigation", { name: "Club" });
      const accountNav = drawer.getByRole("navigation", { name: "Account" });
      const roster = clubNav.getByRole("button", { name: "Roster" });
      await expect(roster).toHaveCSS("justify-content", /start$/);
      const rosterBox = await roster.boundingBox();
      const drawerBody = drawer.locator(".nav-drawer-body");
      const bodyBox = await drawerBody.boundingBox();
      expect(rosterBox && bodyBox && rosterBox.width > bodyBox.width * 0.88).toBe(true);
      await expect(drawer.getByTestId("account-link")).toBeVisible();
      await expect(accountNav.getByRole("button", { name: /Sign Out/ })).toBeVisible();
      await page.getByRole("button", { name: "Close menu" }).click();

      const announce = page.getByRole("button", { name: "New Announcement" });
      await expect(announce).toBeVisible();
      await expect(announce).toHaveClass(/button--primary/);
      await expect(announce).toHaveClass(/operational-action/);
      const announceBox = await announce.boundingBox();
      expect(announceBox && announceBox.x > width * 0.7 && announceBox.y > 600).toBe(true);

      await page.getByRole("button", { name: "Notifications" }).first().click();
      const sheet = page.getByRole("dialog", { name: "Notifications" });
      await expect(sheet).toBeVisible();
      await page.keyboard.press("Escape");

      await announce.click();
      const modal = page.getByRole("dialog", { name: "New Announcement" });
      await expect(modal).toBeVisible();
      const modalBox = await modal.boundingBox();
      expect(modalBox && modalBox.width).toBeLessThanOrEqual(Math.min(640, width));
      expect(modalBox && Math.abs(modalBox.x + modalBox.width / 2 - width / 2) < 48).toBe(true);
      await page.keyboard.press("Escape");

      await page.goto("/roster");
      const filter = page.getByRole("button", { name: "Filter" });
      const search = page.getByPlaceholder("Search for player…");
      await expect(filter).toBeVisible();
      await expect(search).toBeVisible();

      const card = page.locator(".card, [data-slot='table']").first();
      if (await card.count()) {
        const cardBox = await card.boundingBox();
        expect(cardBox && cardBox.width).toBeLessThanOrEqual(width - 24);
        expect(cardBox && cardBox.x).toBeGreaterThanOrEqual(12);
      }
    }
  });
});