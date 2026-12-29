import type { Page } from "@playwright/test";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";
import { API_URL, offsetDaysISO, uniqueEmail } from "../fixtures/api";
import { expect, test } from "../fixtures/test";

async function signInAs(page: Page, token: string, clubId: string) {
  await page.addInitScript(
    ({ token, clubId, TOKEN_KEY, CLUB_KEY }) => {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(CLUB_KEY, clubId);
    },
    { token, clubId, TOKEN_KEY, CLUB_KEY },
  );
}

async function chooseCsv(page: Page, label: string, csv: string) {
  await page.getByRole("button", { name: label, exact: true }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "Import", exact: true }).click();
  await (await chooser).setFiles({ name: "import.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
}

const targets = [
  {
    path: "/roster", label: "Create Player", title: "Roster", name: "Import Keeper",
    csv: () => "Player,Shirt No.\nImport Keeper,12\n",
  },
  {
    path: "/calendar", label: "New Event", title: "Event", name: "Import Training",
    csv: () => `Event Name,Type,Date,Start Time,Location\nImport Training,training,${offsetDaysISO(1)},18:30,City Pitch\n`,
  },
  {
    path: "/finance", label: "Create Transaction", title: "Finance", name: "Import Kit Fund",
    csv: () => `Date,Type,Item,Amount\n${offsetDaysISO(0)},income,Import Kit Fund,25.00\n`,
  },
  {
    path: "/inventory", label: "New Equipment", title: "Inventory", name: "Import Match Balls",
    csv: () => "Item,Type,Quantity,Notes\nImport Match Balls,Ball,8,Size 5\n",
  },
];

test.describe("Page CSV import", () => {
  for (const { path, label, title, name, csv } of targets) {
    test(`${title} creates manually or imports after confirmation`, async ({ page, api }) => {
      const mgr = await api.bootstrapManagerClub("page-csv");
      await signInAs(page, mgr.token, mgr.clubId);
      const targetUrl = path === "/calendar" ? `${path}?date=${offsetDaysISO(1)}` : path;
      await page.goto(targetUrl);
      const trigger = page.getByRole("button", { name: label, exact: true });
      await expect(trigger).toHaveAttribute("aria-haspopup", /^(true|menu)$/);
      await trigger.click();
      await page.getByRole("menuitem", { name: label, exact: true }).click();
      const editor = page.locator('[data-slot="modal-dialog"]');
      await expect(editor).toBeVisible();
      await expect(page.getByRole("menu")).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(editor).toBeHidden();

      const writes: string[] = [];
      page.on("request", (request) => {
        if (request.method() === "POST" && request.url().endsWith("/import")) writes.push(request.url());
      });
      await chooseCsv(page, label, csv());
      const preview = page.getByRole("dialog", { name: `${title} import` });
      await expect(preview.getByRole("grid").getByText(name, { exact: true })).toBeVisible();
      await preview.getByRole("button", { name: "Cancel" }).click();
      await expect(preview).toBeHidden();
      expect(writes).toHaveLength(0);
      await expect(page.getByText(name, { exact: true })).toHaveCount(0);

      await chooseCsv(page, label, csv());
      await preview.getByRole("button", { name: "Confirm" }).click();
      await expect(page.getByText(`${title} data uploaded successfully.`, { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: /uploaded successfully/ })).toHaveCount(0);
      await expect(page.getByText(name, { exact: true })).toBeVisible();
      await expect(page).toHaveURL(targetUrl);
      expect(writes).toHaveLength(1);
    });
  }

  test("Account no longer has a Data accordion item", async ({ page, api }) => {
    const mgr = await api.bootstrapManagerClub("no-account-data");
    await signInAs(page, mgr.token, mgr.clubId);
    await page.goto("/account");
    await expect(page.getByRole("button", { name: "Club", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Data", exact: true })).toHaveCount(0);
  });

  test("duplicate roster players are updated in place only after Yes", async ({ page, api, request }) => {
    const mgr = await api.bootstrapManagerClub("roster-duplicate");
    const { player: keeper } = await api.createPlayer(mgr.token, mgr.clubId, {
      name: "Alex Keeper", shirtNumber: 0, position: "Goalkeeper", contact: "555-0101", goals: 4,
    });
    const email = uniqueEmail("import-keeper");
    await api.createPlayerAccount(mgr.token, mgr.clubId, keeper.id, { email, password: "Password123!" });
    const { player: forward } = await api.createPlayer(mgr.token, mgr.clubId, {
      name: "Bea Striker", shirtNumber: 9, position: "Forward",
    });
    const csv = [
      "Player,Shirt No.,Position,Goals",
      "alex keeper,0,Defender,0",
      "Bea Striker,9,Midfielder,",
      "New Keeper,11,Goalkeeper,",
      "Alex Keeper,23,Goalkeeper,",
    ].join("\n");
    const listPlayers = async () => {
      const response = await request.get(`${API_URL}/clubs/${mgr.clubId}/players`, {
        headers: { Authorization: `Bearer ${mgr.token}` },
      });
      expect(response.ok()).toBe(true);
      return (await response.json()).players;
    };

    await signInAs(page, mgr.token, mgr.clubId);
    await page.goto("/roster");
    await chooseCsv(page, "Create Player", csv);
    const preview = page.getByRole("dialog", { name: "Roster import" });
    const warning = page.getByRole("alertdialog", {
      name: "Below players already exist. Do you want to update the players instead?",
    });

    await preview.getByRole("button", { name: "Confirm" }).click();
    await expect(warning.getByRole("listitem")).toHaveText([
      "Alex Keeper (Shirt No.: 0)",
      "Bea Striker (Shirt No.: 9)",
    ]);
    await warning.getByRole("button", { name: "No" }).click();
    await expect(warning).toBeHidden();
    await expect(preview.getByRole("grid")).toContainText("New Keeper");
    const afterNo = await listPlayers();
    expect(afterNo).toHaveLength(2);
    expect(afterNo).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: keeper.id, position: "Goalkeeper", goals: 4 }),
      expect.objectContaining({ id: forward.id, position: "Forward" }),
    ]));

    await preview.getByRole("button", { name: "Confirm" }).click();
    await warning.getByRole("button", { name: "Yes" }).click();
    await expect(warning).toBeHidden();
    await expect(preview).toBeHidden();
    await expect(page.getByRole("link", { name: "New Keeper" })).toBeVisible();
    const afterYes = await listPlayers();
    expect(afterYes).toHaveLength(4);
    expect(afterYes).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: keeper.id, name: "alex keeper", shirtNumber: 0, position: "Defender", goals: 0, contact: "555-0101", accountEmail: email,
      }),
      expect.objectContaining({ id: forward.id, position: "Midfielder", shirtNumber: 9 }),
      expect.objectContaining({ name: "New Keeper", shirtNumber: 11 }),
      expect.objectContaining({ name: "Alex Keeper", shirtNumber: 23 }),
    ]));
    expect(afterYes.filter((player: { shirtNumber: number | null }) => player.shirtNumber === 0)).toHaveLength(1);
  });

  test("duplicate confirmation rejects a stale match and a reused shirt number", async ({ api, request }) => {
    const mgr = await api.bootstrapManagerClub("roster-stale");
    const existing = { name: "Sam Keeper", shirtNumber: 8, position: "Goalkeeper" };
    const { player } = await api.createPlayer(mgr.token, mgr.clubId, existing);
    const url = `${API_URL}/clubs/${mgr.clubId}`;
    const headers = { Authorization: `Bearer ${mgr.token}` };
    const players = [{ ...existing, position: "Defender" }, { name: "New Player" }];
    const submit = (confirmedPlayerIds: string[]) =>
      request.post(`${url}/import`, { headers, data: { players, confirmedPlayerIds } });

    const review = await submit([]);
    expect(await review.json()).toEqual({
      duplicatePlayers: [{ id: player.id, name: existing.name, shirtNumber: existing.shirtNumber }],
    });
    await api.deletePlayer(mgr.token, mgr.clubId, player.id);
    const { player: replacement } = await api.createPlayer(mgr.token, mgr.clubId, existing);
    const stale = await submit([player.id]);
    expect(stale.status()).toBe(409);
    expect((await stale.json()).error).toContain("The roster changed");

    const duplicateShirt = await request.post(`${url}/players`, {
      headers,
      data: { name: "Other Keeper", shirtNumber: existing.shirtNumber, position: "Goalkeeper" },
    });
    expect(duplicateShirt.status()).toBe(409);
    expect((await duplicateShirt.json()).error).toContain("already used");

    const differentName = await request.post(`${url}/import`, {
      headers,
      data: {
        players: [{ name: "Other Keeper", shirtNumber: existing.shirtNumber, position: "Defender" }],
        confirmedPlayerIds: [],
      },
    });
    expect(differentName.status()).toBe(201);
    expect(await differentName.json()).toEqual({
      duplicatePlayers: [{ id: replacement.id, name: existing.name, shirtNumber: existing.shirtNumber }],
    });

    const roster = await request.get(`${url}/players`, { headers });
    const data = await roster.json();
    expect(data.players).toHaveLength(1);
    expect(data.players[0]).toEqual(expect.objectContaining({ id: replacement.id, position: existing.position }));
  });
});
