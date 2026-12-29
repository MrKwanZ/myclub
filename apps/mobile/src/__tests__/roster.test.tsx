import type { Player, PlayerDetail } from "@myclub/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import { api } from "../api";
import { AddPlayerModal } from "../components/AddPlayerModal";
import { PlayerDetailScreen, attendanceMissesTarget } from "../screens/PlayerDetailScreen";
import { RosterListScreen } from "../screens/RosterListScreen";
import { useSession } from "../session";
import { lightColors } from "../theme";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

const players: Player[] = [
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
    playedMinutes: 90,
    saves: 4,
    comments: "",
    performanceGoals: "",
    injuryArea: "",
    expectedReturnDate: null,
    leaveStart: null,
    leaveEnd: null,
    userId: null,
    accountEmail: null,
    recentAttendance: ["S", "A", "S", "A", "S"],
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
    accountEmail: "striker@club.org",
  },
];

const detail: PlayerDetail = {
  ...players[1],
  attendanceRate: 60,
  savePercentage: 0,
};

describe("attendanceMissesTarget", () => {
  it("is true only when the alert is enabled and the rate is under the target", () => {
    expect(attendanceMissesTarget(60, { attendanceAlertEnabled: true, attendanceAlertPercent: 75 })).toBe(true);
    expect(attendanceMissesTarget(80, { attendanceAlertEnabled: true, attendanceAlertPercent: 75 })).toBe(false);
    expect(attendanceMissesTarget(60, { attendanceAlertEnabled: false, attendanceAlertPercent: 75 })).toBe(false);
    expect(attendanceMissesTarget(60, null)).toBe(false);
  });
});

describe("RosterListScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      token: "tok_mgr",
      clubId: "c1",
      user: { name: "Coach Alex" },
    });
    jest.spyOn(api, "players").mockResolvedValue({ players });
  });

  it("keeps filters in a dialog left of import and omits the roster count", async () => {
    await render(<RosterListScreen />);
    await waitFor(() => expect(screen.getByText("Striker Nine")).toBeTruthy());

    expect(screen.getByText("Roster")).toBeTruthy();
    expect(screen.queryByText(/Roster \(/)).toBeNull();
    expect(screen.queryByLabelText("Add")).toBeNull();
    expect(screen.queryByLabelText("Add Player")).toBeNull();
    expect(screen.getByLabelText("Filter")).toBeTruthy();
    expect(screen.getByLabelText("Import")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Filter"));
    expect(await screen.findByText("Apply Filter")).toBeTruthy();
    expect(screen.getByText("Cancel")).toBeTruthy();
    const positionTags = screen.getAllByText("Forward");
    await fireEvent.press(positionTags[positionTags.length - 1]);
    await fireEvent.press(screen.getByText("Apply Filter"));

    await waitFor(() => expect(screen.queryByText("Keeper One")).toBeNull());
    expect(screen.getByText("Striker Nine")).toBeTruthy();
  });

  it("pages ten roster players at a time with a summary", async () => {
    const many = Array.from({ length: 11 }, (_, index) => ({
      ...players[0],
      id: `p${index + 1}`,
      name: `Player ${String(index + 1).padStart(2, "0")}`,
      shirtNumber: index + 1,
    }));
    jest.spyOn(api, "players").mockResolvedValue({ players: many });
    await render(<RosterListScreen />);
    await waitFor(() => expect(screen.getByText("Player 01")).toBeTruthy());
    expect(screen.getByText("Player 10")).toBeTruthy();
    expect(screen.queryByText("Player 11")).toBeNull();
    expect(screen.getByText("1 to 10 of 11 players")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Next"));
    await waitFor(() => expect(screen.getByText("Player 11")).toBeTruthy());
    expect(screen.queryByText("Player 01")).toBeNull();
    expect(screen.getByText("11 to 11 of 11 players")).toBeTruthy();
  });

  it("starts the add form empty, hides saves, and shows a name error", async () => {
    await render(<AddPlayerModal visible onClose={() => {}} />);
    expect(await screen.findByText("Player Name")).toBeTruthy();
    expect(screen.queryByLabelText("Decrease Goals")).toBeNull();
    expect(screen.queryByLabelText("Saves")).toBeNull();

    const keepers = screen.getAllByText("Goalkeeper");
    await fireEvent.press(keepers[keepers.length - 1]);
    expect(await screen.findByLabelText("Saves")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Add"));
    await waitFor(() => expect(screen.getByText("Name is required.")).toBeTruthy());
  });

  it("opens the device file picker from Import without a CSV modal", async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({ canceled: true, assets: [] });
    await render(<RosterListScreen />);
    await waitFor(() => expect(screen.getByLabelText("Import")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText("Import"));
    await waitFor(() => expect(DocumentPicker.getDocumentAsync).toHaveBeenCalled());
    expect(screen.queryByText("Choose CSV file")).toBeNull();
    expect(screen.queryByText("Import Roster CSV")).toBeNull();
  });
});


describe("PlayerDetailScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      token: "tok_mgr",
      clubId: "c1",
    });
    jest.spyOn(api, "player").mockResolvedValue({ player: detail });
    jest.spyOn(api, "club").mockResolvedValue({
      club: {
        id: "c1",
        name: "Eastside FC",
        description: "",
        goals: "",
        logoUrl: "",
        jerseys: [],
        attendanceAlertEnabled: true,
        attendanceAlertPercent: 75,
      },
    });
  });

  it("colors a missed attendance target red and shows contact beside the account email", async () => {
    await render(<PlayerDetailScreen playerId="p3" />);
    await waitFor(() => expect(screen.getByText("60%")).toBeTruthy());

    expect(screen.getByText("60%")).toHaveStyle({ color: lightColors.danger });
    expect(screen.getByText("Contact")).toBeTruthy();
    expect(screen.getByText("555-0009")).toBeTruthy();
    expect(screen.getByText("striker@club.org")).toBeTruthy();
    expect(screen.queryByLabelText("Decrease Goals")).toBeNull();
  });

  it("opens edit and delete from the lower-right menu and hides saves for a forward", async () => {
    await render(<PlayerDetailScreen playerId="p3" />);
    await waitFor(() => expect(screen.getByLabelText("Player actions")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText("Player actions"));
    await fireEvent.press(await screen.findByText("Edit"));
    expect(screen.queryByLabelText("Saves")).toBeNull();
    expect(screen.queryByLabelText("Increase Goals")).toBeNull();

    await fireEvent.press(screen.getByLabelText("Close"));
    await fireEvent.press(screen.getByLabelText("Player actions"));
    expect(await screen.findByText("Delete")).toBeTruthy();
  });
});
