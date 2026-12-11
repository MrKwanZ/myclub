import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { api } from "../api";
import { PlayDashboardScreen } from "../screens/UpcomingScreen";
import { useSession } from "../session";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

describe("Player Dashboard Screen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      ready: true,
      token: "tok_player",
      user: { id: "u-p", name: "Sam Player", email: "sam@club.org" },
      clubId: "c1",
      role: "player",
      isManager: false,
      isAdmin: false,
      clubOptions: [{ clubId: "c1", name: "Eastside FC", logoUrl: "", role: "player" }],
      activeClub: { clubId: "c1", name: "Eastside FC", logoUrl: "", role: "player" },
      signOut: jest.fn(),
    });
  });

  it("renders upcoming fixtures, personal stats, RSVP actions, and injury status report modal", async () => {
    jest.spyOn(api, "events").mockImplementation(async (_t, _c, query) => {
      if (query?.upcoming === "1") {
        return {
          playerLinked: true,
          events: [
            {
              id: "ev1",
              name: "League Match vs Rovers",
              type: "match",
              date: "2099-05-10",
              startTime: "15:00",
              location: "Main Pitch",
              notes: "Bring blue kit",
              opponent: "Rovers",
              scoreFor: null,
              scoreAgainst: null,
              result: null,
              myAttendance: { status: "unanswered", recordedBy: null },
            },
          ],
        };
      }
      return {
        playerLinked: true,
        events: [
          {
            id: "ev-past",
            name: "Cup Match",
            type: "match",
            date: "2026-11-01",
            startTime: "14:00",
            location: "Stadium",
            notes: "",
            opponent: "City FC",
            scoreFor: 3,
            scoreAgainst: 1,
            result: "win",
          },
        ],
      };
    });

    jest.spyOn(api, "mySummary").mockResolvedValue({
      playerLinked: true,
      attendanceRate: 85,
      totalEvents: 10,
      attendanceAlertEnabled: true,
      attendanceAlertPercent: 75,
      goals: 6,
      assists: 4,
      saves: 0,
      savePercentage: 0,
      isGoalkeeper: false,
      comments: "Great pressing intensity",
      performanceGoals: "Score 10 goals this season",
    });

    const setAttendanceSpy = jest
      .spyOn(api, "setAttendance")
      .mockResolvedValue({ attendance: { status: "present", recordedBy: "player" } });

    const reportStatusSpy = jest
      .spyOn(api, "reportStatus")
      .mockResolvedValue({ player: {} as never });

    await render(<PlayDashboardScreen />);

    await waitFor(() => expect(screen.getByText("League Match vs Rovers")).toBeTruthy());
    expect(screen.getByText("85%")).toBeTruthy();
    expect(screen.getByText("Score 10 goals this season")).toBeTruthy();
    expect(screen.getByText("3 – 1 · WIN")).toBeTruthy();

    await fireEvent.press(screen.getByText("Present"));
    await waitFor(() =>
      expect(setAttendanceSpy).toHaveBeenCalledWith("tok_player", "c1", "ev1", { status: "present" }),
    );

    await fireEvent.press(screen.getByLabelText("Update Status"));
    await waitFor(() => expect(screen.getByText("Update Player Status")).toBeTruthy());

    await fireEvent.changeText(screen.getByPlaceholderText("Right hamstring"), "Left calf");
    await fireEvent.press(screen.getByText("Submit"));

    await waitFor(() =>
      expect(reportStatusSpy).toHaveBeenCalledWith(
        "tok_player",
        "c1",
        expect.objectContaining({ kind: "injury", injuryArea: "Left calf" }),
      ),
    );
  });
});
