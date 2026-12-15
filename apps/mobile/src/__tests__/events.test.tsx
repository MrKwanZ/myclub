import type { ClubEvent } from "@myclub/shared";
import { monthTitle } from "@myclub/shared";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { api } from "../api";
import { ManagerCalendarScreen, missingEventFields } from "../screens/ManagerCalendarScreen";
import { calendarOnRefocus } from "../screens/calendarFocus";
import { useSession } from "../session";
import { lightColors } from "../theme";

let replayFocus: (() => void) | null = null;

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

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

const match: ClubEvent = {
  id: "e1",
  name: "League Cup",
  type: "match",
  date: "2026-01-15",
  startTime: "19:00",
  location: "City Pitch",
  notes: "",
  opponent: "Westside United",
  scoreFor: 2,
  scoreAgainst: 1,
  result: "win",
  lineup: { jerseyUrl: null, players: [] },
};

describe("calendarOnRefocus", () => {
  it("keeps the first visit and returns today's month afterwards", () => {
    const today = new Date(2026, 11, 15);
    expect(calendarOnRefocus(false, today)).toBeNull();
    expect(calendarOnRefocus(true, today)).toEqual({
      year: 2026,
      monthIndex: 11,
      selected: "2026-12-15",
    });
  });
});

describe("missingEventFields", () => {
  it("requires an opponent for a match and ignores it for training", () => {
    const blank = { name: "", type: "", date: "", startTime: "", location: "", opponent: "", isMatch: true };
    expect(missingEventFields(blank).opponent).toBe("Opponent is required.");
    expect(missingEventFields({ ...blank, isMatch: false }).opponent).toBeUndefined();
  });
});

describe("ManagerCalendarScreen", () => {
  beforeEach(() => {
    replayFocus = null;
    (useSession as jest.Mock).mockReturnValue({ token: "tok_mgr", clubId: "c1" });
    jest.spyOn(api, "events").mockResolvedValue({ events: [match] });
  });

  it("colors the score, uses the lineup icon, and omits the add button", async () => {
    await render(<ManagerCalendarScreen initialDate="2026-01-15" />);
    await waitFor(() => expect(screen.getByText("League Cup")).toBeTruthy());

    expect(screen.queryByLabelText("Add")).toBeNull();
    expect(screen.getByText("2 – 1")).toHaveStyle({ color: lightColors.green });
    expect(screen.queryByText(/WIN/)).toBeNull();
    expect(screen.getByLabelText("RectangleCircle")).toBeTruthy();
    expect(screen.getByText(monthTitle(2026, 0))).toBeTruthy();

    await act(async () => {
      replayFocus?.();
      replayFocus?.();
    });
    expect(screen.getByText(monthTitle(new Date().getFullYear(), new Date().getMonth()))).toBeTruthy();
  });

  it("shows field errors and drops the time and optional labels", async () => {
    await render(<ManagerCalendarScreen initialDate="2026-01-15" />);
    await waitFor(() => expect(screen.getByLabelText("Edit / Score")).toBeTruthy());
    await fireEvent.press(screen.getByLabelText("Edit / Score"));

    expect(screen.getByLabelText("Start Time")).toBeTruthy();
    expect(screen.queryByText("Start Time (HH:mm)")).toBeNull();
    expect(screen.getByLabelText("Opponent")).toBeTruthy();
    expect(screen.queryByText("Opponent (optional)")).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Event Name"), "");
    await fireEvent.changeText(screen.getByLabelText("Opponent"), "");
    await fireEvent.press(screen.getByText("Save"));

    expect(await screen.findByText("Event name is required.")).toBeTruthy();
    expect(screen.getByText("Opponent is required.")).toBeTruthy();
  });

  it("deletes the event from the lower-right button after confirmation", async () => {
    let deleted = false;
    jest.spyOn(api, "events").mockImplementation(async () => ({ events: deleted ? [] : [match] }));
    const deleteEvent = jest.spyOn(api, "deleteEvent").mockImplementation(async () => {
      deleted = true;
      return { ok: true };
    });
    await render(<ManagerCalendarScreen initialDate="2026-01-15" />);
    const deleteButton = await screen.findByLabelText("Delete");
    expect(screen.getByLabelText("Trash2")).toHaveProp("color", lightColors.danger);
    expect(screen.queryByText("Delete")).toBeNull();

    await fireEvent.press(deleteButton);
    expect(await screen.findByText("Delete League Cup? This cannot be undone.")).toBeTruthy();
    expect(deleteEvent).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText("Delete this event"));
    await waitFor(() => expect(deleteEvent).toHaveBeenCalledWith("tok_mgr", "c1", "e1"));
    await waitFor(() => expect(screen.queryByText("League Cup")).toBeNull());
  });
});
