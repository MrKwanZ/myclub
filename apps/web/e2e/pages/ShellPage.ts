import { expect, type Page } from "@playwright/test";

export class ShellPage {
  constructor(private readonly page: Page) {}

  navLink(name: string) {
    return this.page.getByRole("navigation", { name: "Club" }).getByRole("button", { name });
  }

  /** Opens the compact burger menu. No effect when the sidebar is already on screen. */
  async openMenu() {
    const menu = this.page.getByTestId("nav-menu");
    if (!(await menu.isVisible())) return;
    const nav = this.page.getByRole("navigation", { name: "Club" });
    if (!(await nav.isVisible())) await menu.click();
    await expect(nav).toBeVisible();
  }

  async expectGreeting(name: RegExp) {
    const menu = this.page.getByTestId("nav-menu");
    if (await menu.isVisible()) {
      await this.openMenu();
      await expect(this.page.getByTestId("mobile-greeting")).toHaveText(name);
      await this.page.getByRole("button", { name: "Close menu" }).click();
      await expect(this.page.getByTestId("mobile-greeting")).toBeVisible();
      return;
    }
    await expect(this.page.getByRole("heading", { name })).toBeVisible();
  }

  async switchClub(clubName: string) {
    await this.openMenu();
    const switcher = this.page.getByTestId("club-switcher");
    await switcher.getByRole("button").click();
    await this.page.getByRole("menuitemradio", { name: clubName }).click().catch(async () => {
      await this.page.getByRole("option", { name: clubName }).click();
    });
  }

  async toggleTheme() {
    await this.page.getByTestId("theme-toggle").click();
  }

  async signOut() {
    await this.openMenu();
    const signOut = this.page.getByRole("button", { name: /Sign Out/i });
    await signOut.scrollIntoViewIfNeeded();
    await signOut.click();
    await expect(this.page).toHaveURL(/\/login/);
  }
}

