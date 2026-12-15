import { fireEvent, render, screen } from "@testing-library/react-native";
import { SettingsBackButton } from "../navigation/SettingsBackButton";

describe("SettingsBackButton", () => {
  it("shows a chevron-left icon and no visible label", async () => {
    const onPress = jest.fn();
    await render(<SettingsBackButton color="#111111" onPress={onPress} />);

    expect(screen.queryByText("Back")).toBeNull();
    expect(screen.getByLabelText("ChevronLeft")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});