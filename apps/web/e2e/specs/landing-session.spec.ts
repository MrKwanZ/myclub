import { test, expect } from "../fixtures/test";
import { AuthPage } from "../pages/AuthPage";
import { SEED } from "../fixtures/seed";

test.describe("Landing page session actions and content", () => {
  test("guests see sign-in and create-club actions and no FAQ", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("button", { name: "Create your club" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Manage Your Club" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "FAQ" })).toHaveCount(0);
    await expect(page.getByText("Who is MyClub for?")).toHaveCount(0);

    if (testInfo.project.name === "chromium-mobile") {
      await page.getByRole("button", { name: "Open menu" }).click();
      const menu = page.getByRole("dialog", { name: "Mobile navigation" });
      await expect(menu.getByRole("link", { name: "FAQ" })).toHaveCount(0);
      await expect(menu.getByRole("link", { name: "Sign in" })).toBeVisible();
      await expect(menu.getByRole("link", { name: "Create your club" })).toBeVisible();
    } else {
      await expect(page.getByRole("link", { name: "FAQ" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Manage Your Club" })).toHaveCount(0);
    }
  });

  test("a signed-in manager stays on the landing page and opens the club from Manage Your Club", async ({
    page,
  }, testInfo) => {
    const auth = new AuthPage(page);
    await auth.gotoLogin();
    await auth.login(SEED.manager.email, SEED.manager.password);
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Create your club" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "FAQ" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Manage Your Club" }).first()).toBeVisible();

    if (testInfo.project.name === "chromium-mobile") {
      await page.getByRole("button", { name: "Open menu" }).click();
      const menuAction = page.getByRole("dialog", { name: "Mobile navigation" }).getByRole("link", { name: "Manage Your Club" });
      await expect(menuAction).toBeVisible();
      await expect(menuAction).toHaveAttribute("href", "/dashboard");
      await menuAction.click();
      await expect(page).toHaveURL(/\/dashboard/);
    } else {
      const navAction = page.getByRole("link", { name: "Manage Your Club" }).first();
      await expect(navAction).toBeVisible();
      await expect(navAction).toHaveAttribute("href", "/dashboard");
      await navAction.click();
      await expect(page).toHaveURL(/\/dashboard/);
    }
  });

  test("a signed-in player stays on the landing page and Manage Your Club opens the player home", async ({
    page,
  }, testInfo) => {
    const auth = new AuthPage(page);
    await auth.gotoLogin();
    await auth.login(SEED.player.email, SEED.player.password);
    await expect(page).toHaveURL(/\/play/);

    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("button", { name: "Manage Your Club" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "FAQ" })).toHaveCount(0);

    if (testInfo.project.name === "chromium-mobile") {
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(
        page.getByRole("dialog", { name: "Mobile navigation" }).getByRole("link", { name: "Manage Your Club" }),
      ).toHaveAttribute("href", "/play");
    } else {
      await expect(page.getByRole("link", { name: "Manage Your Club" }).first()).toHaveAttribute("href", "/play");
    }
  });
});
