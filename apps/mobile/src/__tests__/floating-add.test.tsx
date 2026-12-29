import type { Announcement } from "@myclub/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { api } from "../api";
import { floatingAddBottom, showsFloatingAdd } from "../navigation/floatingAdd";
import { useSession } from "../session";
import { Shell } from "../shell";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

const announcement: Announcement = {
  id: "a1",
  clubId: "c1",
  title: "Pitch closed",
  content: "Training moves to Sunday.",
};

function session(role: "manager" | "player") {
  (useSession as jest.Mock).mockReturnValue({
    ready: true,
    token: "tok",
    user: { id: "u1", name: "Alex", email: "alex@club.org", isAdmin: false },
    clubId: "c1",
    role,
    isManager: role === "manager",
    isAdmin: false,
    clubOptions: [{ clubId: "c1", name: "Eastside FC", logoUrl: "", role }],
    activeClub: { clubId: "c1", name: "Eastside FC", logoUrl: "", role },
    setClubId: jest.fn(),
    signOut: jest.fn(),
  });
}

async function openAddMenu() {
  await fireEvent.press(screen.getAllByLabelText("Add")[0]);
}

describe("showsFloatingAdd", () => {
  it("stays on club pages and hides on Settings, Account, and their subpages", () => {
    expect(showsFloatingAdd("ManagerDashboard")).toBe(true);
    expect(showsFloatingAdd("RosterList")).toBe(true);
    expect(showsFloatingAdd("Finance")).toBe(true);
    expect(showsFloatingAdd("PlayerDetail")).toBe(true);
    expect(showsFloatingAdd(undefined)).toBe(true);
    expect(showsFloatingAdd("SettingsHome")).toBe(false);
    expect(showsFloatingAdd("AccountSettings")).toBe(false);
    expect(showsFloatingAdd("ClubSettings")).toBe(false);
    expect(showsFloatingAdd("Appearance")).toBe(false);
    expect(showsFloatingAdd("Lineup")).toBe(false);
    expect(floatingAddBottom(34)).toBe(99);
  });
});

describe("floating add button", () => {
  beforeEach(() => {
    jest.spyOn(api, "dashboard").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "transactions").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "players").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "events").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "inventory").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "club").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "mySummary").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "announcements").mockResolvedValue({ announcements: [] });
    jest.spyOn(api, "statusNotices").mockResolvedValue({ notices: [] });
    jest.spyOn(api, "attendanceAlerts").mockResolvedValue({ alerts: [] });
    jest.spyOn(api, "createAnnouncement").mockResolvedValue({ announcement });
  });

  it("opens a create menu for a manager", async () => {
    session("manager");
    await render(<Shell />);

    expect(screen.getByLabelText("Add")).toBeTruthy();
    expect(screen.queryByLabelText("Add Player")).toBeNull();
    await openAddMenu();
    expect(screen.getByLabelText("New Announcement")).toBeTruthy();
    expect(screen.getByLabelText("New Player")).toBeTruthy();
    expect(screen.getByLabelText("New Event")).toBeTruthy();
    expect(screen.getByLabelText("New Transaction")).toBeTruthy();
    expect(screen.getByLabelText("New Equipment")).toBeTruthy();
    expect(screen.getByLabelText("New Lineup")).toBeTruthy();
  });

  it("shows the player add button with injury and leave actions", async () => {
    session("player");
    await render(<Shell />);
    expect(screen.getByLabelText("Add")).toBeTruthy();
    await openAddMenu();
    expect(screen.getByLabelText("Injury Report")).toBeTruthy();
    expect(screen.getByLabelText("Leave Request")).toBeTruthy();
    expect(screen.queryByLabelText("New Player")).toBeNull();
  });

  it("opens the leave form with Reason of Leave from the player add button", async () => {
    session("player");
    jest.spyOn(api, "reportStatus").mockResolvedValue({ player: {} as never });
    await render(<Shell />);
    await openAddMenu();
    await fireEvent.press(screen.getByLabelText("Leave Request"));
    expect(await screen.findByText("Update Player Status")).toBeTruthy();
    expect(screen.getByLabelText("Reason of Leave")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Reason of Leave"), "Family trip");
    await fireEvent.press(screen.getByText("Submit"));
    await waitFor(() =>
      expect(api.reportStatus).toHaveBeenCalledWith(
        "tok",
        "c1",
        expect.objectContaining({ kind: "leave", leaveReason: "Family trip" }),
      ),
    );
  });

  it("hides the player add button on Settings", async () => {
    session("player");
    await render(<Shell />);
    fireEvent.press(screen.getByLabelText("Eastside FC club"));
    await fireEvent.press(await screen.findByRole("button", { name: "Settings" }));
    expect(await screen.findByRole("header", { name: "Settings" })).toBeTruthy();
    expect(screen.queryByLabelText("Add")).toBeNull();
  });

  it("creates an announcement from the menu and shows a title error when the form is empty", async () => {
    session("manager");
    await render(<Shell />);
    await openAddMenu();
    await fireEvent.press(screen.getByLabelText("New Announcement"));

    expect(await screen.findByLabelText("Title")).toBeTruthy();
    await fireEvent.press(screen.getAllByLabelText("Add").at(-1)!);
    expect(await screen.findByText("Title is required.")).toBeTruthy();
    expect(api.createAnnouncement).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Title"), "Pitch closed");
    await fireEvent.changeText(screen.getByLabelText("Content"), "Training moves to Sunday.");
    await fireEvent.press(screen.getAllByLabelText("Add").at(-1)!);
    await waitFor(() =>
      expect(api.createAnnouncement).toHaveBeenCalledWith("tok", "c1", {
        title: "Pitch closed",
        content: "Training moves to Sunday.",
      }),
    );
  });

  it("opens the player, event, transaction, and equipment forms from the menu", async () => {
    session("manager");
    await render(<Shell />);

    expect(await screen.findByText("offline")).toBeTruthy();

    await openAddMenu();
    await fireEvent.press(screen.getByLabelText("New Player"));
    expect(await screen.findByLabelText("Player Name")).toBeTruthy();
    expect(screen.getByText("offline")).toBeTruthy();
    expect(screen.queryByText("Could not load roster.")).toBeNull();

    await openAddMenu();
    await fireEvent.press(screen.getByLabelText("New Event"));
    expect(await screen.findByLabelText("Event Name")).toBeTruthy();
    expect(screen.queryByText("Could not load calendar.")).toBeNull();

    await openAddMenu();
    await fireEvent.press(screen.getByLabelText("New Transaction"));
    expect(await screen.findByLabelText("Amount ($)")).toBeTruthy();
    expect(screen.queryByText("Could not load finances.")).toBeNull();

    await openAddMenu();
    await fireEvent.press(screen.getByLabelText("New Equipment"));
    expect(await screen.findByText("Add Equipment")).toBeTruthy();
    expect(screen.queryByText("Could not load inventory.")).toBeNull();
    expect(screen.getAllByLabelText("Add")).toHaveLength(2);
  });

  it("links New Lineup to the lineup page and hides the button on Settings and Account", async () => {
    session("manager");
    await render(
      <GestureHandlerRootView>
        <Shell />
      </GestureHandlerRootView>,
    );

    await openAddMenu();
    await fireEvent.press(screen.getByLabelText("New Lineup"));
    expect(await screen.findByRole("header", { name: "Lineup" })).toBeTruthy();
    expect(screen.queryByLabelText("Add")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText("Add")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("Eastside FC club"));
    await fireEvent.press(await screen.findByRole("button", { name: "Settings" }));
    expect(await screen.findByRole("header", { name: "Settings" })).toBeTruthy();
    expect(screen.queryByText("Lineup")).toBeNull();
    expect(screen.queryByLabelText("Add")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Account" }));
    expect(screen.getByRole("header", { name: "Account" })).toBeTruthy();
    expect(screen.queryByLabelText("Add")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    await fireEvent.press(screen.getByRole("button", { name: "Club" }));
    expect(screen.getByRole("header", { name: "Club" })).toBeTruthy();
    expect(screen.queryByLabelText("Add")).toBeNull();
  });
});
