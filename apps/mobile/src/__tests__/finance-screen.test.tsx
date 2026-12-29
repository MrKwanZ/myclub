import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { FinanceScreen } from "../screens/FinanceScreen";
import { api } from "../api";

jest.mock("../api", () => {
  const actual = jest.requireActual("../api");
  return { ...actual, api: { ...actual.api } };
});

jest.mock("../session", () => ({
  useSession: () => ({
    token: "token",
    clubId: "c1",
    user: { id: "u1", name: "Manager", email: "m@club.test" },
  }),
}));

const transactions = Array.from({ length: 12 }, (_, index) => ({
  id: `t${index + 1}`,
  type: "expense" as const,
  amount: String((index + 1) * 10),
  date: `2026-01-${String(index + 1).padStart(2, "0")}`,
  item: `Item ${index + 1}`,
  notes: "",
}));

describe("FinanceScreen", () => {
  beforeEach(() => {
    jest.spyOn(api, "transactions").mockResolvedValue({
      balance: "900",
      transactions,
    });
  });

  it("shows dashboard-style amounts, hides add, and pages ten rows at a time", async () => {
    await render(<FinanceScreen />);

    await waitFor(() => expect(screen.getByText("Item 12")).toBeTruthy());
    expect(screen.getByText("$120")).toBeTruthy();
    expect(screen.queryByText("-$120")).toBeNull();
    expect(screen.queryByText("+$120")).toBeNull();
    expect(screen.queryByLabelText("Add")).toBeNull();
    expect(screen.queryByText("Add Transaction")).toBeNull();
    expect(screen.queryByLabelText("Back")).toBeNull();
    expect(screen.getByLabelText("Search for transaction…")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Filter"));
    expect(screen.getByText("Apply Filter")).toBeTruthy();
    expect(screen.getByText("Cancel")).toBeTruthy();
    await fireEvent.press(screen.getByText("Cancel"));
    expect(screen.getByText("1 to 10 of 12 transactions")).toBeTruthy();
    expect(screen.queryByText("Item 2")).toBeNull();

    await fireEvent.press(screen.getByLabelText("Next"));
    await waitFor(() => expect(screen.getByText("Item 2")).toBeTruthy());
    expect(screen.getByText("Item 1")).toBeTruthy();
    expect(screen.getByText("11 to 12 of 12 transactions")).toBeTruthy();
  });
});
