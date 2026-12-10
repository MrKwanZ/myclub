import { test, expect } from "../fixtures/test";
import { uniqueEmail } from "../fixtures/api";
import { SEED } from "../fixtures/seed";
import { CLUB_KEY, TOKEN_KEY } from "../../lib/storage";
import { TEST_API_URL } from "../../playwright.config";

test.describe("Player Performance Tracker", () => {
  test("supports Comments & Goals in add/edit forms, Player Comment card, Back to Roster button, and role permissions", async ({
    page,
    browser,
    api,
    request,
  }) => {
    const clubA = await api.bootstrapManagerClub("perf-a");
    const clubB = await api.bootstrapManagerClub("perf-b");

    // Seed a second player in Club A and a player in Club B
    const { player: otherPlayerA } = await api.createPlayer(clubA.token, clubA.clubId, {
      name: "Other Player A",
      position: "Midfielder",
      shirtNumber: 8,
      comments: "Secret coach comment for Other Player A",
      performanceGoals: "Secret goal for Other Player A",
    });

    const { player: playerB } = await api.createPlayer(clubB.token, clubB.clubId, {
      name: "Club B Player",
      position: "Defender",
      shirtNumber: 4,
      comments: "Club B private comment",
      performanceGoals: "Club B private goal",
    });

    // Manager A opens Roster and creates a new player via the Add Player form
    await page.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, clubA.token, clubA.clubId],
    );

    await page.goto("/roster");
    await page.getByRole("button", { name: "Create Player", exact: true }).click();
    await page.getByRole("menuitem", { name: "Create Player", exact: true }).click();
    const createDialog = page.getByRole("dialog");

    const createComments = createDialog.locator('textarea[name="comments"]');
    const createGoals = createDialog.locator('textarea[name="performanceGoals"]');
    await expect(createComments).toBeVisible();
    await expect(createGoals).toBeVisible();

    await createDialog.getByLabel("Name").fill("Taylor Performance");
    await createDialog.getByLabel("Shirt number").fill("10");
    await createComments.fill("Initial coach comment for Taylor");
    await createGoals.fill("Score 12 goals and improve stamina");
    await createDialog.getByRole("button", { name: "Create Player" }).click();
    await expect(createDialog).toBeHidden();

    // Navigate to Taylor's detail page
    await page.getByRole("link", { name: "Taylor Performance" }).click();
    await expect(page).toHaveURL(/\/roster\/.+/);
    const taylorId = page.url().split("/roster/")[1];

    // Verify "Back to Roster" is a Button with a left arrow
    const backBtn = page.getByRole("button", { name: "Back to Roster" });
    await expect(backBtn).toBeVisible();
    await expect(backBtn.locator("svg")).toBeVisible();

    // Verify "Player Comment" card under player details Card
    const commentCard = page.getByTestId("player-comment-card");
    await expect(commentCard).toBeVisible();
    await expect(commentCard.getByRole("heading", { name: "Player Comment" })).toBeVisible();
    await expect(page.getByTestId("player-detail-comments")).toContainText("Initial coach comment for Taylor");
    await expect(page.getByTestId("player-detail-goals")).toContainText("Score 12 goals and improve stamina");

    // Edit player form also shows both TextAreas and updates values
    await page.getByRole("button", { name: "Player actions" }).click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    const editDialog = page.getByRole("dialog");
    const editComments = editDialog.locator('textarea[name="comments"]');
    const editGoals = editDialog.locator('textarea[name="performanceGoals"]');
    await expect(editComments).toBeVisible();
    await expect(editGoals).toBeVisible();

    await editComments.fill("Updated coach comment for Taylor");
    await editGoals.fill("Score 15 goals and 8 assists");
    await editDialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(editDialog).toBeHidden();

    await expect(page.getByTestId("player-detail-comments")).toContainText("Updated coach comment for Taylor");
    await expect(page.getByTestId("player-detail-goals")).toContainText("Score 15 goals and 8 assists");

    // Back to Roster button navigates back to /roster
    await backBtn.click();
    await expect(page).toHaveURL(/\/roster$/);

    // Link login for Taylor and verify player view + permissions
    const taylorEmail = uniqueEmail("taylor-perf");
    const taylorPassword = "Password123!";
    await api.createPlayerAccount(clubA.token, clubA.clubId, taylorId, {
      email: taylorEmail,
      password: taylorPassword,
    });
    const taylorLogin = await api.login({ email: taylorEmail, password: taylorPassword });

    // Player can view their own goals on Dashboard under Attendance and Performance
    const playerContext = await browser.newContext();
    const playerPage = await playerContext.newPage();
    await playerPage.addInitScript(
      ([tKey, cKey, tVal, cVal]) => {
        localStorage.setItem(tKey, tVal);
        localStorage.setItem(cKey, cVal);
      },
      [TOKEN_KEY, CLUB_KEY, taylorLogin.token, clubA.clubId],
    );
    await playerPage.goto("/play");
    const perfGoalsCard = playerPage.getByTestId("player-performance-goals");
    await expect(perfGoalsCard).toBeVisible();
    await expect(perfGoalsCard).toContainText("Score 15 goals and 8 assists");
    await playerContext.close();

    // Player cannot view other players' comments and goals via API
    const baseApi = TEST_API_URL;
    const playerRosterRes = await request.get(`${baseApi}/clubs/${clubA.clubId}/players`, {
      headers: { Authorization: `Bearer ${taylorLogin.token}` },
    });
    expect(playerRosterRes.status()).toBe(403);

    const otherPlayerRes = await request.get(`${baseApi}/clubs/${clubA.clubId}/players/${otherPlayerA.id}`, {
      headers: { Authorization: `Bearer ${taylorLogin.token}` },
    });
    expect(otherPlayerRes.status()).toBe(403);

    // Manager A can view Club A players, but CANNOT view Club B players
    const mgrClubARes = await request.get(`${baseApi}/clubs/${clubA.clubId}/players/${taylorId}`, {
      headers: { Authorization: `Bearer ${clubA.token}` },
    });
    expect(mgrClubARes.status()).toBe(200);
    const mgrClubAData = await mgrClubARes.json();
    expect(mgrClubAData.player.comments).toBe("Updated coach comment for Taylor");
    expect(mgrClubAData.player.performanceGoals).toBe("Score 15 goals and 8 assists");

    const mgrCrossClubRes = await request.get(`${baseApi}/clubs/${clubB.clubId}/players/${playerB.id}`, {
      headers: { Authorization: `Bearer ${clubA.token}` },
    });
    expect(mgrCrossClubRes.status()).toBe(403);

    // Admin can view players' comments and goals across ALL clubs (Club A & Club B)
    const adminLogin = await api.login({ email: SEED.admin.email, password: SEED.admin.password });
    const adminClubARes = await request.get(`${baseApi}/clubs/${clubA.clubId}/players/${otherPlayerA.id}`, {
      headers: { Authorization: `Bearer ${adminLogin.token}` },
    });
    expect(adminClubARes.status()).toBe(200);
    const adminClubAData = await adminClubARes.json();
    expect(adminClubAData.player.comments).toBe("Secret coach comment for Other Player A");
    expect(adminClubAData.player.performanceGoals).toBe("Secret goal for Other Player A");

    const adminClubBRes = await request.get(`${baseApi}/clubs/${clubB.clubId}/players/${playerB.id}`, {
      headers: { Authorization: `Bearer ${adminLogin.token}` },
    });
    expect(adminClubBRes.status()).toBe(200);
    const adminClubBData = await adminClubBRes.json();
    expect(adminClubBData.player.comments).toBe("Club B private comment");
    expect(adminClubBData.player.performanceGoals).toBe("Club B private goal");
  });
});
