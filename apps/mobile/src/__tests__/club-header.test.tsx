import type { Club } from "@myclub/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { api } from "../api";
import { ClubHeader } from "../components/ClubHeader";
import { useSession } from "../session";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

const club: Club = {
  id: "c1",
  name: "Eastside FC",
  description: "A neighbourhood club.",
  goals: "Win the county cup.",
  logoUrl: "",
  jerseys: [],
  attendanceAlertEnabled: false,
  attendanceAlertPercent: null,
};

describe("ClubHeader", () => {
  const onOpenSettings = jest.fn();
  const onOpenClubSettings = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      token: "tok",
      clubId: "c1",
      activeClub: { clubId: "c1", name: "Eastside FC", logoUrl: "https://cdn.example/logo.png", role: "manager" },
    });
    jest.spyOn(api, "club").mockResolvedValue({ club });
    jest.spyOn(api, "events").mockResolvedValue({
      events: [
        {
          id: "old",
          name: "Old",
          type: "match",
          date: "2026-01-01",
          startTime: "12:00",
          location: "Pitch",
          notes: "",
          opponent: "Old Town",
          scoreFor: 0,
          scoreAgainst: 1,
          result: "loss",
        },
        {
          id: "w",
          name: "W",
          type: "match",
          date: "2026-06-01",
          startTime: "12:00",
          location: "Pitch",
          notes: "",
          opponent: "A",
          scoreFor: 1,
          scoreAgainst: 0,
          result: "win",
        },
        {
          id: "d",
          name: "D",
          type: "match",
          date: "2026-05-01",
          startTime: "12:00",
          location: "Pitch",
          notes: "",
          opponent: "B",
          scoreFor: 1,
          scoreAgainst: 1,
          result: "draw",
        },
        {
          id: "l",
          name: "L",
          type: "match",
          date: "2026-04-01",
          startTime: "12:00",
          location: "Pitch",
          notes: "",
          opponent: "C",
          scoreFor: 0,
          scoreAgainst: 2,
          result: "loss",
        },
        {
          id: "w2",
          name: "W2",
          type: "match",
          date: "2026-03-01",
          startTime: "12:00",
          location: "Pitch",
          notes: "",
          opponent: "D",
          scoreFor: 3,
          scoreAgainst: 1,
          result: "win",
        },
        {
          id: "d2",
          name: "D2",
          type: "match",
          date: "2026-02-01",
          startTime: "12:00",
          location: "Pitch",
          notes: "",
          opponent: "E",
          scoreFor: 0,
          scoreAgainst: 0,
          result: "draw",
        },
      ],
    });
  });

  it("centers the club name and opens settings from the header button", async () => {
    await render(<ClubHeader onOpenSettings={onOpenSettings} onOpenClubSettings={onOpenClubSettings} />);

    expect(screen.getByRole("header", { name: "Eastside FC" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it("opens a club sheet with the five newest results, description, goals, and club settings", async () => {
    await render(<ClubHeader onOpenSettings={onOpenSettings} onOpenClubSettings={onOpenClubSettings} />);

    fireEvent.press(screen.getByLabelText("Eastside FC club"));

    await waitFor(() => expect(screen.getByText("A neighbourhood club.")).toBeTruthy());
    expect(api.events).toHaveBeenCalledWith("tok", "c1", { finished: "1" });
    expect(screen.getByText("Win the county cup.")).toBeTruthy();
    expect(screen.getAllByText("W").map((node) => node.props.children)).toEqual(["W", "W"]);
    expect(screen.getAllByLabelText("Win")).toHaveLength(2);
    expect(screen.getAllByLabelText("Draw")).toHaveLength(2);
    expect(screen.getAllByLabelText("Loss")).toHaveLength(1);
    expect(screen.queryByText("No description yet.")).toBeNull();

    expect(screen.queryByLabelText("HouseCog")).toBeNull();
    await fireEvent.press(screen.getByText("Club Settings"));
    expect(onOpenClubSettings).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText("A neighbourhood club.")).toBeNull());
  });

  it("replaces the club header with the open settings page name", async () => {
    const onBack = jest.fn();
    await render(
      <ClubHeader
        title="Account"
        onBack={onBack}
        onOpenSettings={onOpenSettings}
        onOpenClubSettings={onOpenClubSettings}
      />,
    );

    expect(screen.getByRole("header", { name: "Account" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Eastside FC" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
