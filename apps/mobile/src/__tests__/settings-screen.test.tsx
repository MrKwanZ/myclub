import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { api } from "../api";
import { AppearanceScreen } from "../screens/AppearanceScreen";
import { AttendanceAlertScreen } from "../screens/AttendanceAlertScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { useSession } from "../session";
import { ThemeProvider } from "../theme";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

const setClubId = jest.fn().mockResolvedValue(undefined);
const signOut = jest.fn().mockResolvedValue(undefined);

function session() {
  (useSession as jest.Mock).mockReturnValue({
    ready: true,
    token: "tok",
    user: { id: "u1", name: "Coach Alex", email: "coach@club.org", isAdmin: false },
    clubId: "c1",
    role: "manager",
    isManager: true,
    isAdmin: false,
    clubOptions: [
      { clubId: "c1", name: "Eastside FC", logoUrl: "", role: "manager" },
      { clubId: "c2", name: "Westside United", logoUrl: "", role: "player" },
    ],
    activeClub: { clubId: "c1", name: "Eastside FC", logoUrl: "", role: "manager" },
    setClubId,
    signOut,
    signIn: jest.fn(),
    refreshUser: jest.fn(),
  });
}

const links = {
  onOpenAccount: jest.fn(),
  onOpenClub: jest.fn(),
  onOpenAttendanceAlert: jest.fn(),
  onOpenAppearance: jest.fn(),
  onOpenMatches: jest.fn(),
  onOpenAttendance: jest.fn(),
  onCreateClub: jest.fn(),
  onOpenPrivacy: jest.fn(),
};

describe("SettingsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    session();
  });

  it("shows You, Personalization, Stats, Account, and Sign Out", async () => {
    await render(<SettingsScreen {...links} />);

    expect(screen.getByRole("header", { name: "You" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Personalization" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Stats" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Account" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Account" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Club" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Attendance alert" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Appearance" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Matches" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Attendance" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Switch Clubs" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign Out" })).toBeTruthy();
    expect(screen.getByLabelText("CircleUserRound")).toBeTruthy();
    expect(screen.getByLabelText("House")).toBeTruthy();
    expect(screen.getByLabelText("Bell")).toBeTruthy();
    expect(screen.getByLabelText("Palette")).toBeTruthy();
    expect(screen.getByLabelText("Trophy")).toBeTruthy();
    expect(screen.getByLabelText("CircleCheckBig")).toBeTruthy();
  });

  it("opens each settings destination and signs out", async () => {
    await render(<SettingsScreen {...links} />);

    await fireEvent.press(screen.getByRole("button", { name: "Account" }));
    await fireEvent.press(screen.getByRole("button", { name: "Club" }));
    await fireEvent.press(screen.getByRole("button", { name: "Attendance alert" }));
    await fireEvent.press(screen.getByRole("button", { name: "Appearance" }));
    await fireEvent.press(screen.getByRole("button", { name: "Matches" }));
    await fireEvent.press(screen.getByRole("button", { name: "Attendance" }));
    await fireEvent.press(screen.getByRole("button", { name: "Sign Out" }));
    expect(screen.queryByRole("button", { name: "Finance" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Inventory" })).toBeNull();

    expect(links.onOpenAccount).toHaveBeenCalledTimes(1);
    expect(links.onOpenClub).toHaveBeenCalledTimes(1);
    expect(links.onOpenAttendanceAlert).toHaveBeenCalledTimes(1);
    expect(links.onOpenAppearance).toHaveBeenCalledTimes(1);
    expect(links.onOpenMatches).toHaveBeenCalledTimes(1);
    expect(links.onOpenAttendance).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("lists the user’s clubs in a bottom sheet and can create a club", async () => {
    await render(<SettingsScreen {...links} />);

    expect(screen.queryByText("Westside United")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Switch Clubs" }));

    expect(screen.getAllByText("Switch Clubs").length).toBeGreaterThan(1);
    expect(screen.getByText("Eastside FC")).toBeTruthy();
    expect(screen.getByText("Westside United")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create Club" })).toBeTruthy();
    expect(screen.getByLabelText("CirclePlus")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Westside United" }));
    expect(setClubId).toHaveBeenCalledWith("c2");

    await fireEvent.press(screen.getByRole("button", { name: "Switch Clubs" }));
    await fireEvent.press(screen.getByRole("button", { name: "Create Club" }));
    expect(links.onCreateClub).toHaveBeenCalledTimes(1);
  });
});

describe("AttendanceAlertScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    session();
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
    jest.spyOn(api, "updateClub").mockResolvedValue({
      club: {
        id: "c1",
        name: "Eastside FC",
        description: "",
        goals: "",
        logoUrl: "",
        jerseys: [],
        attendanceAlertEnabled: true,
        attendanceAlertPercent: 80,
      },
    });
  });

  it("hides the percentage until the attendance alert is turned on", async () => {
    await render(<AttendanceAlertScreen />);

    await waitFor(() => expect(screen.getByRole("switch", { name: "Attendance alert" })).toBeTruthy());
    expect(screen.queryByLabelText("Minimum Attendance (%)")).toBeNull();

    await fireEvent.press(screen.getByRole("switch", { name: "Attendance alert" }));
    expect(screen.getByLabelText("Minimum Attendance (%)")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Minimum Attendance (%)"), "80");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.updateClub).toHaveBeenCalledWith(
        "tok",
        "c1",
        expect.objectContaining({ attendanceAlertEnabled: true, attendanceAlertPercent: 80 }),
      ),
    );

    await fireEvent.press(screen.getByRole("switch", { name: "Attendance alert" }));
    expect(screen.queryByLabelText("Minimum Attendance (%)")).toBeNull();
  });
});

describe("AppearanceScreen", () => {
  it("toggles between light and dark mode", async () => {
    await render(
      <ThemeProvider>
        <AppearanceScreen />
      </ThemeProvider>,
    );

    const toggle = screen.getByRole("switch", { name: "Dark mode" });
    expect(toggle.props.accessibilityState.checked).toBe(false);

    await fireEvent.press(toggle);
    await waitFor(() => expect(screen.getByRole("switch", { name: "Dark mode" }).props.accessibilityState.checked).toBe(true));

    await fireEvent.press(screen.getByRole("switch", { name: "Dark mode" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Dark mode" }).props.accessibilityState.checked).toBe(false));
  });
});
