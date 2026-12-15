import type { ClubEvent, Player } from "@myclub/shared";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { api } from "../api";
import { LineupScreen } from "../screens/LineupScreen";
import { useSession } from "../session";

let replayFocus: (() => void) | null = null;

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

jest.mock("@react-navigation/native", () => {
  const React = require("react") as typeof import("react");
  return {
    useFocusEffect: (effect: () => void | (() => void)) => {
      replayFocus = () => {
        effect();
      };
      React.useEffect(() => {
        const cleanup = effect();
        return typeof cleanup === "function" ? cleanup : undefined;
      }, [effect]);
    },
  };
});

function player(partial: Pick<Player, "id" | "name" | "position" | "shirtNumber">): Player {
  return {
    contact: "",
    status: "active",
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    playedMinutes: 0,
    saves: 0,
    comments: "",
    performanceGoals: "",
    injuryArea: "",
    expectedReturnDate: null,
    leaveStart: null,
    leaveEnd: null,
    userId: null,
    accountEmail: null,
    recentAttendance: [],
    ...partial,
  };
}

const jersey =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const roster = [
  player({ id: "p1", name: "Keeper One", position: "Goalkeeper", shirtNumber: 1 }),
  player({ id: "p3", name: "Striker Nine", position: "Forward", shirtNumber: 9 }),
];

const match: ClubEvent = {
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

describe("LineupScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    replayFocus = null;
    (useSession as jest.Mock).mockReturnValue({
      ready: true,
      token: "tok_mgr",
      clubId: "c1",
      role: "admin",
    });
    jest.spyOn(api, "players").mockResolvedValue({ players: roster });
    jest.spyOn(api, "club").mockResolvedValue({
      club: {
        id: "c1",
        name: "Eastside FC",
        description: "",
        goals: "",
        logoUrl: "",
        jerseys: [jersey],
        attendanceAlertEnabled: false,
        attendanceAlertPercent: null,
      },
    });
    jest.spyOn(api, "events").mockResolvedValue({ events: [match] });
    jest.spyOn(api, "saveEventLineup").mockResolvedValue({ event: match });
  });

  async function renderLineup() {
    await render(
      <GestureHandlerRootView>
        <LineupScreen />
      </GestureHandlerRootView>,
    );
    await waitFor(() => expect(screen.getByLabelText("Lineup options")).toBeTruthy());
  }

  async function chooseKeeperAndJersey() {
    await fireEvent.press(screen.getByLabelText("Lineup options"));
    await fireEvent.press(screen.getByLabelText("Jersey 1"));
    await fireEvent.press(screen.getByLabelText("Keeper One"));
    await fireEvent.press(screen.getByText("Done"));
  }

  it("blocks both save actions when the board is empty", async () => {
    await renderLineup();
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    await fireEvent.press(screen.getByText("As matchday lineup"));
    expect(screen.getByText("Please add player to the lineup board")).toBeTruthy();
    expect(api.saveEventLineup).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    await fireEvent.press(screen.getByText("As image"));
    expect(screen.getByText("Please add player to the lineup board")).toBeTruthy();
    expect(api.events).not.toHaveBeenCalled();
  });

  it("opens a save menu with matchday first and image second", async () => {
    await renderLineup();
    expect(screen.getByRole("button", { name: "Reset" }).props.style).toEqual({ width: "100%" });
    expect(screen.getByRole("button", { name: "Save" }).props.style).toEqual({ width: "100%" });
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    const menu = within(screen.getByLabelText("Save lineup"));
    const options = menu.getAllByText(/^As /);
    expect(options.map((option) => option.props.children)).toEqual(["As matchday lineup", "As image"]);
    expect(menu.getByLabelText("Calendar")).toBeTruthy();
    expect(menu.getByLabelText("Image")).toBeTruthy();
  });

  it("clears the board after reset is confirmed", async () => {
    await renderLineup();
    await chooseKeeperAndJersey();
    expect(screen.getByText("Keeper One")).toBeTruthy();

    await fireEvent.press(screen.getByText("Reset"));
    await fireEvent.press(screen.getByText("Clear the board"));

    expect(screen.queryByText("Keeper One")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Lineup options"));
    expect(screen.getByLabelText("Keeper One").props.accessibilityState).toEqual({ selected: false });
  });

  it("draws the selected jersey instead of the default circle", async () => {
    await renderLineup();
    await chooseKeeperAndJersey();

    expect(screen.getByLabelText("Keeper One jersey").props.source).toEqual({ uri: jersey });
  });

  it("returns to the initial board after saving and after leaving the page", async () => {
    await renderLineup();
    await chooseKeeperAndJersey();
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    await fireEvent.press(screen.getByText("As matchday lineup"));
    await fireEvent.press(screen.getByText("Save Lineup"));

    await waitFor(() => expect(screen.queryByText("Keeper One")).toBeNull());
    expect(screen.queryByLabelText("Keeper One jersey")).toBeNull();
    expect(screen.getByText("Lineup saved to matchday event.")).toBeTruthy();

    await chooseKeeperAndJersey();
    expect(screen.getByLabelText("Keeper One jersey")).toBeTruthy();
    await act(async () => {
      replayFocus?.();
    });
    expect(screen.queryByText("Keeper One")).toBeNull();
    expect(screen.queryByLabelText("Keeper One jersey")).toBeNull();
  });
});
