import type { Club } from "@myclub/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { api } from "../api";
import { ClubHeader } from "../components/ClubHeader";
import { formatNotificationStamp } from "../components/notificationToast";
import { lightColors } from "../theme";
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

const setClubId = jest.fn().mockResolvedValue(undefined);

function countHorizontalPadding(node: unknown, padding: number): number {
  if (!node || typeof node !== "object") return 0;
  if (Array.isArray(node)) return node.reduce((sum, child) => sum + countHorizontalPadding(child, padding), 0);
  const record = node as { props?: { style?: unknown }; children?: unknown };
  const style = StyleSheet.flatten(record.props?.style as never);
  const own = style?.paddingHorizontal === padding ? 1 : 0;
  return own + countHorizontalPadding(record.children, padding);
}

describe("ClubHeader", () => {
  const onOpenSettings = jest.fn();
  const onOpenNotification = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      token: "tok",
      clubId: "c1",
      clubOptions: [
        { clubId: "c1", name: "Eastside FC", logoUrl: "", role: "manager" },
        { clubId: "c2", name: "Westside United", logoUrl: "", role: "player" },
      ],
      activeClub: { clubId: "c1", name: "Eastside FC", logoUrl: "https://cdn.example/logo.png", role: "manager" },
      setClubId,
    });
    jest.spyOn(api, "notifications").mockResolvedValue({
      notifications: [
        {
          id: "n1",
          clubId: "c1",
          title: "Match reminder",
          description: "Kickoff tomorrow",
          variant: "default",
          kind: "event",
          eventDate: "2026-12-20",
          createdAt: "2026-12-16T08:00:00.000Z",
        },
      ],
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

  it("opens settings from the club sheet and switches clubs from the name", async () => {
    await render(<ClubHeader onOpenSettings={onOpenSettings} onOpenNotification={onOpenNotification} />);

    expect(screen.getByRole("header", { name: "Eastside FC" })).toBeTruthy();
    expect(screen.getByLabelText("ChevronDown")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();

    fireEvent.press(screen.getByLabelText("Eastside FC club"));
    await fireEvent.press(await screen.findByRole("button", { name: "Settings" }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByLabelText("Switch club, Eastside FC"));
    expect(screen.getByText("Westside United")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Westside United" }));
    expect(setClubId).toHaveBeenCalledWith("c2");
  });

  it("shows the past three days of toast messages from the bell", async () => {
    await render(<ClubHeader onOpenSettings={onOpenSettings} onOpenNotification={onOpenNotification} />);

    expect(screen.queryByText("Notifications")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("Notifications")).toBeTruthy();
    expect(await screen.findByText("Match reminder")).toBeTruthy();
    expect(screen.getByText(formatNotificationStamp("2026-12-16T08:00:00.000Z"))).toBeTruthy();
    expect(screen.getByTestId("notification-dot-n1", { includeHiddenElements: true }).props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ backgroundColor: lightColors.inkFaint })]),
    );
    expect(api.notifications).toHaveBeenCalledWith("tok", "c1");
    await fireEvent.press(screen.getByLabelText("Match reminder"));
    expect(onOpenNotification).toHaveBeenCalledWith({ kind: "calendar", eventDate: "2026-12-20" });
  });

  it("opens a club sheet with the five newest results, description, and goals", async () => {
    await render(<ClubHeader onOpenSettings={onOpenSettings} onOpenNotification={onOpenNotification} />);

    fireEvent.press(screen.getByLabelText("Eastside FC club"));

    await waitFor(() => expect(screen.getByText("A neighbourhood club.")).toBeTruthy());
    expect(countHorizontalPadding(screen.toJSON(), 12)).toBeGreaterThan(1);
    expect(api.events).toHaveBeenCalledWith("tok", "c1", { finished: "1" });
    expect(screen.getByText("Win the county cup.")).toBeTruthy();
    expect(screen.getAllByText("W").map((node) => node.props.children)).toEqual(["W", "W"]);
    expect(screen.getAllByLabelText("Win")).toHaveLength(2);
    expect(screen.getAllByLabelText("Draw")).toHaveLength(2);
    expect(screen.getAllByLabelText("Loss")).toHaveLength(1);
    expect(screen.queryByText("No description yet.")).toBeNull();

    expect(screen.getByRole("button", { name: "Settings" })).toBeTruthy();
    expect(screen.queryByText("Settings")).toBeNull();
    expect(screen.queryByText("Club Settings")).toBeNull();
  });

  it("replaces the club header with the open settings page name", async () => {
    const onBack = jest.fn();
    await render(
      <ClubHeader
        title="Account"
        onBack={onBack}
        onOpenSettings={onOpenSettings}
        onOpenNotification={onOpenNotification}
      />,
    );

    expect(screen.getByRole("header", { name: "Account" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Eastside FC" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
