import type { ClubEvent, Player } from "@myclub/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { api } from "../api";
import { AdminScreen } from "../screens/AdminScreen";
import { FinanceScreen } from "../screens/FinanceScreen";
import { InventoryScreen } from "../screens/InventoryScreen";
import { LineupScreen } from "../screens/LineupScreen";
import { RosterListScreen } from "../screens/RosterListScreen";
import { useSession } from "../session";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

jest.mock("@react-navigation/native", () => {
  const React = require("react") as typeof import("react");
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      React.useEffect(() => {
        const cleanup = effect();
        return typeof cleanup === "function" ? cleanup : undefined;
      }, [effect]);
    },
  };
});

const samplePlayers: Player[] = [
  {
    id: "p1",
    name: "Keeper One",
    position: "Goalkeeper",
    shirtNumber: 1,
    contact: "555-0001",
    status: "active",
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    playedMinutes: 180,
    saves: 12,
    comments: "",
    performanceGoals: "",
    injuryArea: "",
    expectedReturnDate: null,
    leaveStart: null,
    leaveEnd: null,
    userId: null,
    accountEmail: null,
    recentAttendance: ["S", "S"],
  },
  {
    id: "p2",
    name: "Keeper Two",
    position: "Goalkeeper",
    shirtNumber: 13,
    contact: "555-0013",
    status: "active",
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    playedMinutes: 0,
    saves: 2,
    comments: "",
    performanceGoals: "",
    injuryArea: "",
    expectedReturnDate: null,
    leaveStart: null,
    leaveEnd: null,
    userId: null,
    accountEmail: null,
    recentAttendance: ["S", "A"],
  },
  {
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
  },
];

describe("Manager & Super Admin screens", () => {
  const mockSetClubId = jest.fn().mockResolvedValue(undefined);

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
      setClubId: mockSetClubId,
      refreshUser: jest.fn().mockResolvedValue(null),
      signOut: jest.fn(),
    });
  });

  it("filters RosterListScreen by search and opens PlayerDetail callback", async () => {
    jest.spyOn(api, "players").mockResolvedValue({ players: samplePlayers });
    const onSelect = jest.fn();

    await render(<RosterListScreen onSelectPlayer={onSelect} />);

    await waitFor(() => expect(screen.getByText("Striker Nine")).toBeTruthy());
    await fireEvent.changeText(screen.getByPlaceholderText("Search player name…"), "Striker");

    await waitFor(() => expect(screen.queryByText("Keeper One")).toBeNull());
    await fireEvent.press(screen.getByText("Striker Nine"));
    expect(onSelect).toHaveBeenCalledWith("p3");
  });

  it("enforces Goalkeeper limit on LineupScreen and saves lineup to upcoming match", async () => {
    jest.spyOn(api, "players").mockResolvedValue({ players: samplePlayers });
    jest.spyOn(api, "club").mockResolvedValue({
      club: {
        id: "c1",
        name: "Eastside FC",
        description: "",
        goals: "",
        logoUrl: "",
        jerseys: [],
        attendanceAlertEnabled: false,
        attendanceAlertPercent: null,
      },
    });
    const upcomingMatch: ClubEvent = {
      id: "m1",
      name: "Sunday Derby",
      type: "match",
      date: "2099-05-12",
      startTime: "16:00",
      location: "City Park",
      notes: "",
      opponent: "United",
      scoreFor: null,
      scoreAgainst: null,
      result: null,
    };
    jest.spyOn(api, "events").mockResolvedValue({ events: [upcomingMatch] });
    const saveLineupSpy = jest.spyOn(api, "saveEventLineup").mockResolvedValue({ event: upcomingMatch });

    await render(
      <GestureHandlerRootView>
        <LineupScreen />
      </GestureHandlerRootView>,
    );
    await waitFor(() => expect(screen.getByLabelText("Lineup options")).toBeTruthy());
    await fireEvent.press(screen.getByLabelText("Lineup options"));
    await waitFor(() => expect(screen.getByLabelText("Keeper One")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText("Keeper One"));
    await fireEvent.press(screen.getByLabelText("Keeper Two"));
    await waitFor(() =>
      expect(screen.getByText("Only 1 player(s) allowed in Goalkeeper position")).toBeTruthy(),
    );

    await fireEvent.press(screen.getByLabelText("Striker Nine"));
    await fireEvent.press(screen.getByText("Done"));
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    await fireEvent.press(screen.getByText("As matchday lineup"));
    await waitFor(() => expect(screen.getByText("Sunday Derby")).toBeTruthy());
    await fireEvent.press(screen.getByText("Save Lineup"));

    await waitFor(() =>
      expect(saveLineupSpy).toHaveBeenCalledWith(
        "tok_mgr",
        "c1",
        "m1",
        expect.objectContaining({
          players: expect.arrayContaining([
            expect.objectContaining({ playerId: "p1" }),
            expect.objectContaining({ playerId: "p3" }),
          ]),
        }),
      ),
    );
  });

  it("renders FinanceScreen transactions", async () => {
    jest.spyOn(api, "transactions").mockResolvedValue({
      balance: "900",
      transactions: [
        { id: "t1", type: "income", amount: "1000", date: "2026-12-01", item: "Sponsor", notes: "Local cafe" },
        { id: "t2", type: "expense", amount: "100", date: "2026-12-02", item: "Cones", notes: "" },
      ],
    });
    await render(<FinanceScreen />);
    await waitFor(() => expect(screen.getByText("Sponsor")).toBeTruthy());
    expect(screen.getByText("$900")).toBeTruthy();
  });

  it("renders InventoryScreen equipment items", async () => {
    jest.spyOn(api, "inventory").mockResolvedValue({
      items: [
        { id: "i1", item: "Match Balls", type: "Ball", quantity: 14, notes: "Size 5" },
      ],
    });
    await render(<InventoryScreen />);
    await waitFor(() => expect(screen.getByText("Match Balls")).toBeTruthy());
    expect(screen.getByText("14")).toBeTruthy();
  });

  it("renders AdminScreen users & clubs and switches into a club", async () => {
    jest.spyOn(api, "adminUsers").mockResolvedValue({
      users: [
        {
          id: "row-1",
          userId: "u1",
          membershipId: "m1",
          name: "Alex Coach",
          role: "manager",
          email: "alex@club.org",
          clubId: "c1",
          clubName: "Eastside FC",
          createdAt: "2026-10-01T10:00:00.000Z",
          lastLoginAt: null,
        },
      ],
    });
    jest.spyOn(api, "adminClubs").mockResolvedValue({
      clubs: [
        { id: "c1", name: "Eastside FC", createdAt: "2026-10-01T10:00:00.000Z" },
        { id: "c2", name: "Westside FC", createdAt: "2026-10-02T10:00:00.000Z" },
      ],
    });

    await render(<AdminScreen />);
    await waitFor(() => expect(screen.getByText("Alex Coach")).toBeTruthy());

    await fireEvent.press(screen.getByText("Clubs (2)"));
    await waitFor(() => expect(screen.getByText("Westside FC")).toBeTruthy());

    await fireEvent.press(screen.getAllByLabelText("Open Club")[1]);
    expect(mockSetClubId).toHaveBeenCalledWith("c2");
  });
});
