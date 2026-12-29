import type { ClubEvent, Player } from "@myclub/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { api } from "../api";
import { ManagerDashboardScreen, dashboardResultColor, monthAxisLabel } from "../screens/ManagerDashboardScreen";
import { useSession } from "../session";
import { lightColors } from "../theme";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

const derby: ClubEvent = {
  id: "e1",
  name: "Sunday Derby",
  type: "match",
  date: "2026-11-20",
  startTime: "15:00",
  location: "City Park",
  notes: "",
  opponent: "United",
  scoreFor: 2,
  scoreAgainst: 1,
  result: "win",
};

const nextMatch: ClubEvent = {
  id: "e2",
  name: "Cup Semi",
  type: "match",
  date: "2026-12-28",
  startTime: "16:00",
  location: "Riverside",
  notes: "",
  opponent: "Rovers",
  scoreFor: null,
  scoreAgainst: null,
  result: null,
};

const striker: Player = {
  id: "p3",
  name: "Striker Nine",
  position: "Forward",
  shirtNumber: 9,
  contact: "555-0009",
  status: "injured",
  goals: 8,
  assists: 3,
  yellowCards: 1,
  redCards: 0,
  playedMinutes: 400,
  saves: 0,
  comments: "",
  performanceGoals: "",
  injuryArea: "Ankle",
  expectedReturnDate: "2026-12-20",
  leaveStart: null,
  leaveEnd: null,
  userId: null,
  accountEmail: null,
  recentAttendance: ["S", "A"],
};

describe("monthAxisLabel", () => {
  it("shows the short month and drops the year", () => {
    expect(monthAxisLabel("2026-01")).toBe("Jan");
    expect(monthAxisLabel("2026-12")).toBe("Dec");
  });
});

describe("dashboardResultColor", () => {
  it("colors a win green, a draw grey, and a loss red", () => {
    expect(dashboardResultColor("win", lightColors)).toBe(lightColors.green);
    expect(dashboardResultColor("draw", lightColors)).toBe(lightColors.inkMuted);
    expect(dashboardResultColor("loss", lightColors)).toBe(lightColors.danger);
    expect(dashboardResultColor(null, lightColors)).toBe(lightColors.inkMuted);
  });
});

describe("ManagerDashboardScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      ready: true,
      token: "tok_mgr",
      user: { id: "u-mgr", name: "Coach Alex", email: "coach@club.org", isAdmin: true },
      clubId: "c1",
      role: "admin",
      isManager: true,
      isAdmin: true,
      clubOptions: [{ clubId: "c1", name: "Eastside FC", logoUrl: "", role: "admin" }],
      activeClub: { clubId: "c1", name: "Eastside FC", logoUrl: "", role: "admin" },
      setClubId: jest.fn(),
      refreshUser: jest.fn(),
      signOut: jest.fn(),
    });
    jest.spyOn(api, "dashboard").mockResolvedValue({
      playerCount: 18,
      attendanceRate: 82,
      attendanceWindowDays: 30,
      wins: 6,
      losses: 2,
      draws: 1,
      balance: "1450",
      income: "2500",
      expense: "1050",
      topScorers: [{ id: "p3", name: "Striker Nine", total: 8 }],
      topAssists: [{ id: "p3", name: "Striker Nine", total: 3 }],
      injured: [{ id: "p3", name: "Striker Nine", injuryArea: "Ankle", expectedReturnDate: "2026-12-20" }],
      incoming: [nextMatch],
      pastResults: [derby],
      upcoming: [],
    });
    jest.spyOn(api, "transactions").mockResolvedValue({
      balance: "1450",
      transactions: [{ id: "t1", type: "income", amount: "500", date: "2026-12-01", item: "Dues", notes: "" }],
    });
    jest.spyOn(api, "players").mockResolvedValue({ players: [striker] });
  });

  it("shows Finance, Fixtures, and Players, with finance figures and no announce action", async () => {
    await render(<ManagerDashboardScreen />);

    await waitFor(() => expect(screen.getByText("$1,450")).toBeTruthy());
    expect(screen.getByText("Finance")).toBeTruthy();
    expect(screen.getByText("Fixtures")).toBeTruthy();
    expect(screen.getByText("Players")).toBeTruthy();
    expect(screen.getByText("$2,500")).toBeTruthy();
    expect(screen.getByText("$1,050")).toBeTruthy();
    expect(screen.getByText("Dues")).toBeTruthy();
    expect(screen.getByText("$500")).toBeTruthy();
    expect(screen.queryByText("+$500")).toBeNull();
    expect(screen.getByText("Monthly Balance")).toBeTruthy();
    expect(screen.getByText("Dec")).toBeTruthy();
    expect(screen.queryByText("Dec 2026")).toBeNull();
    expect(screen.queryByLabelText("Announce")).toBeNull();
    expect(screen.queryByText("Eastside FC")).toBeNull();
    expect(screen.queryByText("82%")).toBeNull();
    expect(screen.queryByText("Publish Announcement")).toBeNull();
  });

  it("colors the latest score and shows the yearly legend on Fixtures", async () => {
    await render(<ManagerDashboardScreen />);
    await waitFor(() => expect(screen.getByText("Fixtures")).toBeTruthy());

    fireEvent.press(screen.getByText("Fixtures"));

    await waitFor(() => expect(screen.getByText("Cup Semi")).toBeTruthy());
    const score = screen.getByText("2 – 1");
    expect(score).toHaveStyle({ color: lightColors.green });
    expect(screen.queryByText("WIN")).toBeNull();
    expect(screen.getByLabelText("Yearly result legend")).toBeTruthy();
    expect(screen.getByText("Wins: 6")).toBeTruthy();
    expect(screen.getByText("Draws: 1")).toBeTruthy();
    expect(screen.getByText("Losses: 2")).toBeTruthy();
  });

  it("replaces roster size with the roster table and shows scorers, assists, and injuries", async () => {
    await render(<ManagerDashboardScreen />);
    await waitFor(() => expect(screen.getByText("Players")).toBeTruthy());

    fireEvent.press(screen.getByText("Players"));

    await waitFor(() => expect(screen.getByText("8 goals")).toBeTruthy());
    expect(screen.getByText("3 assists")).toBeTruthy();
    expect(screen.getByText("Forward")).toBeTruthy();
    expect(screen.getByText("Injured")).toBeTruthy();
    expect(screen.getByText(/Striker Nine: Ankle - Expected back/)).toBeTruthy();
    expect(screen.queryByText("18")).toBeNull();
    expect(screen.queryByText("82%")).toBeNull();
  });
});
