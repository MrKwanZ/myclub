import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { InventoryScreen } from "../screens/InventoryScreen";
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

const items = Array.from({ length: 15 }, (_, index) => ({
  id: `i${index + 1}`,
  item: index === 14 ? "Med Kit" : `Item ${index + 1}`,
  type: index === 14 ? ("Medical" as const) : ("Ball" as const),
  quantity: index + 1,
  notes: "",
}));

describe("InventoryScreen", () => {
  beforeEach(() => {
    jest.spyOn(api, "inventory").mockResolvedValue({ items });
  });

  it("keeps search above the table, drops the count, and pages ten rows at a time", async () => {
    await render(<InventoryScreen />);

    expect(screen.getByText("Inventory")).toBeTruthy();
    expect(screen.queryByText(/^Inventory \(/)).toBeNull();
    expect(screen.getByLabelText("Search equipment…")).toBeTruthy();

    await waitFor(() => expect(screen.getByText("Item 1")).toBeTruthy());
    expect(screen.getByText("Item 10")).toBeTruthy();
    expect(screen.queryByText("Med Kit")).toBeNull();

    const labels: string[] = [];
    const seen = new WeakSet<object>();
    const walk = (node: unknown) => {
      if (node == null || typeof node !== "object") {
        if (typeof node === "string") labels.push(node);
        return;
      }
      if (seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      const record = node as { children?: unknown; props?: { accessibilityLabel?: unknown; placeholder?: unknown } };
      const label = record.props?.accessibilityLabel ?? record.props?.placeholder;
      if (typeof label === "string") labels.push(label);
      walk(record.children);
    };
    walk(screen.toJSON());
    expect(labels.indexOf("Search equipment…")).toBeLessThan(labels.indexOf("Item 1"));

    fireEvent.scroll(screen.getByTestId("inventory-scroll"), {
      nativeEvent: {
        contentOffset: { y: 600, x: 0 },
        contentSize: { height: 1000, width: 320 },
        layoutMeasurement: { height: 400, width: 320 },
      },
    });

    await waitFor(() => expect(screen.getByText("Med Kit")).toBeTruthy());
    expect(screen.getByText("Item 1")).toBeTruthy();
  });

  it("keeps filter and sort inside the sliders button until Apply Filter", async () => {
    await render(<InventoryScreen />);
    await waitFor(() => expect(screen.getByText("Item 1")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText("Filter"));
    expect(screen.getByText("Apply Filter")).toBeTruthy();
    expect(screen.getByText("Cancel")).toBeTruthy();
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getAllByText("Quantity").length).toBeGreaterThan(0);
    expect(screen.getByText("Direction")).toBeTruthy();
    expect(screen.getByText("Ascending")).toBeTruthy();

    await fireEvent.press(screen.getByText("Medical"));
    await fireEvent.press(screen.getByText("Cancel"));
    expect(screen.getByText("Item 1")).toBeTruthy();
    expect(screen.queryByText("Med Kit")).toBeNull();

    await fireEvent.press(screen.getByLabelText("Filter"));
    await fireEvent.press(screen.getByText("Medical"));
    await fireEvent.press(screen.getByText("Apply Filter"));

    await waitFor(() => expect(screen.getByText("Med Kit")).toBeTruthy());
    expect(screen.queryByText("Item 1")).toBeNull();
  });
});
