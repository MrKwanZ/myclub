import type { AuthUser } from "@myclub/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Text, View } from "react-native";
import { api } from "../api";
import { SessionProvider, useSession } from "../session";
import { readStored } from "../storage";
import { Button } from "../ui";

jest.mock("../storage", () => ({
  readStored: jest.fn(),
  writeStored: jest.fn().mockResolvedValue(undefined),
  removeStored: jest.fn().mockResolvedValue(undefined),
}));

const adminUser: AuthUser = {
  id: "u-admin",
  email: "admin@myclub.app",
  name: "Super Admin",
  avatarUrl: "",
  contact: "",
  isAdmin: true,
  clubs: [
    { id: "c1", name: "Administrator", logoUrl: "" },
    { id: "c2", name: "Eastside FC", logoUrl: "" },
  ],
  memberships: [
    { clubId: "c1", role: "admin", club: { id: "c1", name: "Administrator", logoUrl: "" } },
  ],
};

function Probe() {
  const session = useSession();
  return (
    <View>
      <Text testID="ready">{String(session.ready)}</Text>
      <Text testID="role">{session.role ?? "none"}</Text>
      <Text testID="clubId">{session.clubId ?? "none"}</Text>
      <Text testID="clubCount">{String(session.clubOptions.length)}</Text>
      <Text testID="isManager">{String(session.isManager)}</Text>
      <Text testID="isAdmin">{String(session.isAdmin)}</Text>
      <Button label="Switch Eastside" onPress={() => void session.setClubId("c2")} />
      <Button label="Sign Out" onPress={() => void session.signOut()} />
    </View>
  );
}

describe("SessionProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("restores saved token and allows Super Admin to switch across all clubs", async () => {
    (readStored as jest.Mock).mockImplementation(async (key: string) =>
      key === "myclub_token" ? "tok_saved" : null,
    );
    jest.spyOn(api, "me").mockResolvedValue({ user: adminUser });

    await render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("ready").props.children).toBe("true"));
    expect(screen.getByTestId("role").props.children).toBe("admin");
    expect(screen.getByTestId("clubId").props.children).toBe("c1");
    expect(screen.getByTestId("clubCount").props.children).toBe("2");
    expect(screen.getByTestId("isManager").props.children).toBe("true");
    expect(screen.getByTestId("isAdmin").props.children).toBe("true");

    await fireEvent.press(screen.getByText("Switch Eastside"));
    await waitFor(() => expect(screen.getByTestId("clubId").props.children).toBe("c2"));

    await fireEvent.press(screen.getByText("Sign Out"));
    await waitFor(() => expect(screen.getByTestId("role").props.children).toBe("none"));
  });
});
