import { fireEvent, render, screen } from "@testing-library/react-native";
import { Button, Card, Pill } from "../ui";

describe("HeroUI Native UI wrappers", () => {
  it("hides the visible label on icon buttons and keeps it accessible", async () => {
    const onPress = jest.fn();
    await render(<Button label="Add player" icon={<></>} onPress={onPress} />);

    expect(screen.queryByText("Add player")).toBeNull();
    fireEvent.press(screen.getByLabelText("Add player"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("keeps the label visible when a button has no icon", async () => {
    await render(<Button label="Sign in" onPress={() => {}} />);
    expect(screen.getByText("Sign in")).toBeTruthy();
  });

  it("shows icon and label when iconPlacement is leading", async () => {
    await render(
      <Button label="Save" iconPlacement="leading" icon={<></>} onPress={() => {}} />,
    );
    expect(screen.getByText("Save")).toBeTruthy();
  });

  it("renders status chips and card content", async () => {
    await render(
      <Card>
        <Pill text="Leisure" tone="leisure" />
      </Card>,
    );
    expect(screen.getByText("Leisure")).toBeTruthy();
  });
});
