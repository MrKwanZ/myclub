import { render, screen } from "@testing-library/react-native";
import { Component, type ReactNode } from "react";
import { Text } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";

jest.unmock("react-native-safe-area-context");

const initialMetrics = {
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
  frame: { x: 0, y: 0, width: 390, height: 844 },
};

/** Same call HeroUI menu content makes after the portal mounts it. */
function MenuContent() {
  const insets = useSafeAreaInsets();
  return <Text>{`top ${insets.top}`}</Text>;
}

const safeAreaError =
  "No safe area value available. Make sure you are rendering `<SafeAreaProvider>` at the top of your app.";

class ErrorBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }

  render() {
    if (this.state.message) return <Text>{this.state.message}</Text>;
    return this.props.children;
  }
}

describe("player actions menu safe area", () => {
  it("throws when the menu portal is outside SafeAreaProvider", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    function OldTree() {
      return (
        <ErrorBoundary>
          <SafeAreaProvider initialMetrics={initialMetrics}>
            <Text>Player</Text>
          </SafeAreaProvider>
          <MenuContent />
        </ErrorBoundary>
      );
    }

    await render(<OldTree />);
    expect(screen.getByText(safeAreaError)).toBeTruthy();
  });

  it("reads insets when SafeAreaProvider wraps the screen and the menu portal", async () => {
    function FixedTree() {
      return (
        <SafeAreaProvider initialMetrics={initialMetrics}>
          <Text>Player</Text>
          <MenuContent />
        </SafeAreaProvider>
      );
    }

    await render(<FixedTree />);
    expect(screen.getByText("top 47")).toBeTruthy();
  });
});
