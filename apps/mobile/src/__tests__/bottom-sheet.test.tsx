import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text, TurboModuleRegistry } from "react-native";
import { BottomSheetPanel } from "../ui";

describe("BottomSheetPanel", () => {
  const originalGet = TurboModuleRegistry.get.bind(TurboModuleRegistry);
  const getTurboModule = jest.spyOn(TurboModuleRegistry, "get");

  beforeEach(() => {
    getTurboModule.mockImplementation((name) =>
      name === "TrueSheetModule" ? {} : originalGet(name),
    );
  });

  afterAll(() => {
    getTurboModule.mockRestore();
  });

  it("presents the sheet when visible and closes it from the close button", async () => {
    const onClose = jest.fn();
    const view = await render(
      <BottomSheetPanel visible={false} title="Switch Clubs" onClose={onClose}>
        <Text>Westside United</Text>
      </BottomSheetPanel>,
    );

    expect(screen.queryByText("Westside United")).toBeNull();
    expect(screen.queryByText("Switch Clubs")).toBeNull();

    view.rerender(
      <BottomSheetPanel
        visible
        title="Switch Clubs"
        onClose={onClose}
        leading={<Text>Club Settings</Text>}
        footer={<Text>Done</Text>}
      >
        <Text>Westside United</Text>
      </BottomSheetPanel>,
    );

    expect(await screen.findByText("Westside United")).toBeTruthy();
    expect(screen.getByText("Switch Clubs")).toBeTruthy();
    expect(screen.getByText("Club Settings")).toBeTruthy();
    expect(screen.getByText("Done")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Westside United")).toBeNull();
  });

  it("keeps the sheet open in Expo Go when TrueSheet is not linked", async () => {
    getTurboModule.mockImplementation((name) =>
      name === "TrueSheetModule" ? null : originalGet(name),
    );
    const onClose = jest.fn();

    await render(
      <BottomSheetPanel visible title="Switch Clubs" onClose={onClose}>
        <Text>Westside United</Text>
      </BottomSheetPanel>,
    );

    expect(screen.getByText("Westside United")).toBeTruthy();
    expect(screen.getByText("Switch Clubs")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
