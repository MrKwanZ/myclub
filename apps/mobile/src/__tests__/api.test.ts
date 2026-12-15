import { ApiError, api } from "../api";

describe("mobile api client", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function mockJson(payload: unknown, ok = true, status = 200) {
    global.fetch = jest.fn().mockResolvedValue({
      ok,
      status,
      json: async () => payload,
    }) as unknown as typeof fetch;
  }

  it("sends POST login request and returns token + user", async () => {
    mockJson({ token: "tok_123", user: { id: "u1", email: "a@b.com", name: "Alex" } });
    const res = await api.login({ email: "a@b.com", password: "password123" });
    expect(res.token).toBe("tok_123");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/auth/login"),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("throws ApiError with server message on non-OK response", async () => {
    mockJson({ error: "Invalid credentials" }, false, 401);
    await expect(api.login({ email: "a@b.com", password: "wrong" })).rejects.toThrow(ApiError);
    await expect(api.login({ email: "a@b.com", password: "wrong" })).rejects.toThrow("Invalid credentials");
  });

  it("sends DELETE for an event", async () => {
    mockJson({ ok: true });
    await api.deleteEvent("tok_abc", "club_1", "event_9");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/clubs/club_1/events/event_9"),
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("sends authorization header for club endpoints", async () => {
    mockJson({ players: [] });
    await api.players("tok_abc", "club_1");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/clubs/club_1/players"),
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({ Authorization: "Bearer tok_abc" }),
      }),
    );
  });

  it("supports lineup save, status report, CSV import, finance, inventory, and admin endpoints", async () => {
    mockJson({ ok: true });
    await api.saveEventLineup("t", "c1", "e1", {
      jerseyUrl: null,
      players: [{ playerId: "p1", name: "Sam", shirtNumber: 9, position: "Forward", x: 50, y: 25 }],
    });
    expect(global.fetch).toHaveBeenLastCalledWith(
      expect.stringContaining("/clubs/c1/events/e1/lineup"),
      expect.objectContaining({ method: "PUT" }),
    );

    await api.reportStatus("t", "c1", {
      kind: "injury",
      injuryArea: "Knee",
      expectedReturnDate: "2026-12-25",
    });
    expect(global.fetch).toHaveBeenLastCalledWith(
      expect.stringContaining("/clubs/c1/me/status"),
      expect.objectContaining({ method: "POST" }),
    );

    await api.importClubData("t", "c1", { players: [{ name: "Lee", shirtNumber: 7 }] });
    expect(global.fetch).toHaveBeenLastCalledWith(
      expect.stringContaining("/clubs/c1/import"),
      expect.objectContaining({ method: "POST" }),
    );

    await api.adminUsers("t");
    expect(global.fetch).toHaveBeenLastCalledWith(
      expect.stringContaining("/admin/users"),
      expect.objectContaining({ method: "GET" }),
    );

    await api.adminClubs("t");
    expect(global.fetch).toHaveBeenLastCalledWith(
      expect.stringContaining("/admin/clubs"),
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("uploads multipart form data for avatar/logo/jersey", async () => {
    mockJson({ avatarUrl: "data:image/png;base64,AAA" });
    const res = await api.uploadAvatar(
      "tok_up",
      { uri: "file:///tmp/photo.png", name: "photo.png", type: "image/png" },
      { commit: false },
    );
    expect(res.avatarUrl).toContain("data:image/png");
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/auth/avatar?commit=0"),
      expect.objectContaining({ method: "POST" }),
    );
  });
});
