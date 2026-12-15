import type { LineupPlayer } from "@myclub/shared";
import { render, screen } from "@testing-library/react-native";
import { GestureHandlerRootView, type GestureTouchEvent } from "react-native-gesture-handler";
import type { MutableRefObject } from "react";
import {
  createPitchDragGesture,
  draggedPitchPercent,
  LineupPitch,
  playerIdAtPitchPoint,
} from "../components/LineupPitch";

const samplePlayer: LineupPlayer = {
  playerId: "p1",
  name: "Keeper One",
  shirtNumber: 1,
  position: "Goalkeeper",
  x: 50,
  y: 88,
};

const overlapPlayer: LineupPlayer = {
  playerId: "p2",
  name: "Keeper Two",
  shirtNumber: 13,
  position: "Goalkeeper",
  x: 50,
  y: 88,
};

function dragHarness(players: LineupPlayer[] = [samplePlayer], scrollHandlerTag: number | null = null) {
  const onMovePlayer = jest.fn();
  const onSelectPlayer = jest.fn();
  const refs = {
    current: {
      players,
      pitchWidth: 300,
      pitchHeight: 400,
      selectedPlayerId: null,
      onMovePlayer,
      onSelectPlayer,
    },
  };
  const drag = {
    current: { playerId: null, startX: 0, startY: 0, originX: 0, originY: 0 },
  } as MutableRefObject<{
    playerId: string | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>;
  const gesture = createPitchDragGesture(scrollHandlerTag, refs, drag);
  return { gesture, onMovePlayer, onSelectPlayer, refs, drag };
}

function touch(x: number, y: number) {
  return {
    handlerTag: 1,
    numberOfTouches: 1,
    state: 0,
    eventType: 1,
    pointerType: 0,
    changedTouches: [],
    allTouches: [{ id: 1, x, y, absoluteX: x, absoluteY: y }],
  } as GestureTouchEvent;
}

describe("LineupPitch drag", () => {
  it("finds a player only when the touch is on that token", () => {
    expect(playerIdAtPitchPoint([samplePlayer], 300, 400, 140, 340)).toBe("p1");
    expect(playerIdAtPitchPoint([samplePlayer], 300, 400, 10, 10)).toBeNull();
    expect(playerIdAtPitchPoint([overlapPlayer, samplePlayer], 300, 400, 140, 340, "p2")).toBe("p2");
  });

  it("moves a dragged player from the touch delta and ignores nudges", () => {
    expect(draggedPitchPercent({ x: 50, y: 88 }, { x: 1, y: 1 }, { width: 300, height: 400 })).toBeNull();
    expect(draggedPitchPercent({ x: 50, y: 88 }, { x: 30, y: -40 }, { width: 300, height: 400 })).toEqual({
      x: 60,
      y: 78,
    });
    expect(draggedPitchPercent({ x: 4, y: 4 }, { x: -80, y: -80 }, { width: 300, height: 400 })).toEqual({
      x: 4,
      y: 4,
    });
  });

  it("blocks the parent scroll gesture and drags only the touched player", () => {
    const { gesture, onMovePlayer, onSelectPlayer } = dragHarness([samplePlayer], 12);
    const blocked = gesture.config.blocksHandlers?.[0] as { current?: { handlerTag?: number } } | undefined;
    expect(blocked?.current?.handlerTag).toBe(12);

    const state = { begin: () => {}, activate: () => {}, fail: () => {}, end: () => {}, handlerTag: 0 };
    gesture.handlers.onTouchesDown?.(touch(10, 10), state);
    gesture.handlers.onTouchesMove?.(touch(80, 80), state);
    expect(onSelectPlayer).not.toHaveBeenCalled();
    expect(onMovePlayer).not.toHaveBeenCalled();

    gesture.handlers.onTouchesDown?.(touch(140, 340), state);
    expect(onSelectPlayer).toHaveBeenCalledWith("p1");
    gesture.handlers.onTouchesMove?.(touch(141, 341), state);
    expect(onMovePlayer).not.toHaveBeenCalled();
    gesture.handlers.onTouchesMove?.(touch(170, 300), state);
    expect(onMovePlayer).toHaveBeenCalledWith("p1", 60, 78);
  });

  it("does not block scrolling when the pitch gesture has no scroll handler", () => {
    const { gesture } = dragHarness();
    expect(gesture.config.blocksHandlers).toBeUndefined();
  });

  it("renders an interactive pitch and a read-only pitch", async () => {
    await render(
      <GestureHandlerRootView>
        <LineupPitch
          interactive
          players={[samplePlayer]}
          scrollHandlerTag={4}
          onTapPitch={() => {}}
          onMovePlayer={() => {}}
          onSelectPlayer={() => {}}
        />
      </GestureHandlerRootView>,
    );
    expect(screen.getByTestId("lineup-pitch")).toBeTruthy();
    expect(screen.getByText("Keeper One")).toBeTruthy();
  });

  it("renders a read-only pitch without a drag gesture", async () => {
    await render(<LineupPitch players={[samplePlayer]} />);
    expect(screen.getByTestId("lineup-pitch")).toBeTruthy();
    expect(screen.getByText("Keeper One")).toBeTruthy();
  });
});
