import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { api } from "../api";
import { useSession } from "../session";
import { Shell } from "../shell";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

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

function toolbarTestIds() {
  const ids: string[] = [];
  function walk(node: unknown) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const record = node as { props?: { testID?: string }; children?: unknown };
    if (record.props?.testID?.startsWith("toolbar-")) ids.push(record.props.testID);
    walk(record.children);
  }
  walk(screen.toJSON());
  return ids;
}

describe("mobile toolbar", () => {
  beforeEach(() => {
    jest.spyOn(api, "dashboard").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "transactions").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "players").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "events").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "mySummary").mockRejectedValue(new Error("offline"));
    jest.spyOn(api, "announcements").mockResolvedValue({ announcements: [] });
    jest.spyOn(api, "statusNotices").mockResolvedValue({ notices: [] });
    jest.spyOn(api, "attendanceAlerts").mockResolvedValue({ alerts: [] });
  });

  it("shows Dashboard, Roster, Events, Finance, and Inventory for a manager", async () => {
    session("manager");
    await render(<Shell />);

    expect(toolbarTestIds()).toEqual([
      "toolbar-dashboard",
      "toolbar-roster",
      "toolbar-events",
      "toolbar-finance",
      "toolbar-inventory",
    ]);
    expect(within(screen.getByTestId("toolbar-dashboard")).getAllByLabelText("Gauge").length).toBeGreaterThan(0);
    expect(within(screen.getByTestId("toolbar-roster")).getAllByLabelText("FileUser").length).toBeGreaterThan(0);
    expect(within(screen.getByTestId("toolbar-events")).getAllByLabelText("Calendar").length).toBeGreaterThan(0);
    expect(within(screen.getByTestId("toolbar-finance")).getAllByLabelText("CreditCard").length).toBeGreaterThan(0);
    expect(within(screen.getByTestId("toolbar-inventory")).getAllByLabelText("Package").length).toBeGreaterThan(0);
    expect(screen.queryByText("Lineup")).toBeNull();
  });

  it("shows Dashboard and Events for a player", async () => {
    session("player");
    await render(<Shell />);

    expect(toolbarTestIds()).toEqual(["toolbar-dashboard", "toolbar-events"]);
    expect(within(screen.getByTestId("toolbar-dashboard")).getAllByLabelText("Gauge").length).toBeGreaterThan(0);
    expect(within(screen.getByTestId("toolbar-events")).getAllByLabelText("Calendar").length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("FileUser")).toBeNull();
  });

  it("opens Settings from the header button", async () => {
    session("manager");
    await render(<Shell />);

    fireEvent.press(screen.getByLabelText("Eastside FC club"));
    await fireEvent.press(await screen.findByRole("button", { name: "Settings" }));
    expect(await screen.findByRole("header", { name: "Settings" })).toBeTruthy();
    expect(screen.queryByText("Notifications")).toBeNull();
    expect(screen.queryByText("Lineup")).toBeNull();
    expect(screen.queryByRole("button", { name: "Finance" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Inventory" })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Account" }));
    expect(screen.getByRole("header", { name: "Account" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("header", { name: "Settings" })).toBeTruthy();
  });
});
