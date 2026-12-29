import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { api } from "../api";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { useSession } from "../session";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

describe("Auth screens", () => {
  const mockSignIn = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      ready: true,
      token: null,
      user: null,
      clubId: null,
      role: null,
      isManager: false,
      isAdmin: false,
      clubOptions: [],
      activeClub: null,
      signIn: mockSignIn,
      refreshUser: jest.fn(),
      signOut: jest.fn(),
      setClubId: jest.fn(),
    });
  });

  it("validates login form and signs in via api.login", async () => {
    jest.spyOn(api, "login").mockResolvedValue({
      token: "tok_login",
      user: {
        id: "u1",
        email: "coach@club.org",
        name: "Coach",
        avatarUrl: "",
        contact: "",
        isAdmin: false,
        clubs: [],
        memberships: [{ clubId: "c1", role: "manager", club: { id: "c1", name: "FC", logoUrl: "" } }],
      },
    });

    await render(<LoginScreen />);

    await fireEvent.press(screen.getAllByText("Sign in")[1]);
    await waitFor(() => expect(screen.getByText("Email is required.")).toBeTruthy());
    expect(screen.getByText("Password is required.")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Email"), "coach@club.org");
    await fireEvent.changeText(screen.getByLabelText("Password"), "secret123");
    await fireEvent.press(screen.getAllByText("Sign in")[1]);

    await waitFor(() =>
      expect(mockSignIn).toHaveBeenCalledWith("tok_login", expect.objectContaining({ id: "u1" })),
    );
  });

  it("advances RegisterScreen through multi-step club creation wizard", async () => {
    const createdUser = {
      id: "u2",
      email: "new@club.org",
      name: "Jordan",
      avatarUrl: "",
      contact: "",
      isAdmin: false,
      clubs: [],
      memberships: [{ clubId: "c-new", role: "manager", club: { id: "c-new", name: "North FC", logoUrl: "" } }],
    };

    jest.spyOn(api, "register").mockResolvedValue({ user: createdUser });
    jest.spyOn(api, "login").mockResolvedValue({ token: "tok_new", user: createdUser });
    const createClubSpy = jest.spyOn(api, "createClub").mockResolvedValue({
      club: {
        id: "c-new",
        name: "North FC",
        description: "",
        goals: "",
        logoUrl: "",
        jerseys: [],
        attendanceAlertEnabled: false,
        attendanceAlertPercent: null,
      },
      user: createdUser,
    });
    jest.spyOn(api, "me").mockResolvedValue({ user: createdUser });

    await render(<RegisterScreen />);
    expect(screen.queryByText("Back")).toBeNull();
    expect(screen.getByText(/Already belongs to a club\?/)).toBeTruthy();
    expect(screen.getByText("Sign in")).toBeTruthy();
    await fireEvent.press(screen.getByText("Next"));
    await waitFor(() => expect(screen.getByText("Name is required.")).toBeTruthy());

    await fireEvent.changeText(screen.getByLabelText("Your name"), "Jordan");
    await fireEvent.changeText(screen.getByLabelText("Email"), "new@club.org");
    await fireEvent.changeText(screen.getByLabelText("Password"), "password123");
    await fireEvent.press(screen.getByText("Next"));

    await waitFor(() => expect(screen.getByLabelText("Club name")).toBeTruthy());
    await fireEvent.changeText(screen.getByPlaceholderText("Eastside FC"), "North FC");
    await fireEvent.press(screen.getAllByText("Next").at(-1)!);

    await waitFor(() => expect(screen.getByText("Club: North FC")).toBeTruthy());
    await fireEvent.press(screen.getByText("Create club"));

    await waitFor(() => expect(createClubSpy).toHaveBeenCalledWith("tok_new", expect.objectContaining({ name: "North FC" })));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith("tok_new", createdUser, "c-new"));
  });
});
