import type { LineupPlayer, MatchLineup } from "@myclub/shared";
import { useMemo, useRef, useState, type MutableRefObject, type RefObject } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { Gesture, GestureDetector, type GestureTouchEvent, type GestureType } from "react-native-gesture-handler";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { useTheme } from "../theme";
import { ModalSheet } from "../ui";

const PITCH_ASPECT = 3 / 4; // width / height = 0.75 (portrait soccer pitch)
const MARKER_WIDTH = 64;
const MARKER_HEIGHT = 54;
const MARKER_OFFSET_X = MARKER_WIDTH / 2;
const MARKER_OFFSET_Y = 28;
const DRAG_START_DISTANCE = 2;

export interface LineupPitchProps {
  players: LineupPlayer[];
  jerseyUrl?: string | null;
  interactive?: boolean;
  selectedPlayerId?: string | null;
  /** Native scroll-view gesture tag. The pitch pan blocks it so the screen does not scroll. */
  scrollHandlerTag?: number | null;
  onSelectPlayer?: (playerId: string) => void;
  onMovePlayer?: (playerId: string, x: number, y: number) => void;
  onTapPitch?: (x: number, y: number) => void;
}

type PitchDragRefs = {
  players: LineupPlayer[];
  pitchWidth: number;
  pitchHeight: number;
  selectedPlayerId?: string | null;
  onSelectPlayer?: (playerId: string) => void;
  onMovePlayer?: (playerId: string, x: number, y: number) => void;
};

type PitchDragState = {
  playerId: string | null;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
};

export function playerIdAtPitchPoint(
  players: LineupPlayer[],
  pitchWidth: number,
  pitchHeight: number,
  x: number,
  y: number,
  selectedPlayerId?: string | null,
) {
  const hits = players.filter((player) => {
    const left = (player.x / 100) * pitchWidth - MARKER_OFFSET_X;
    const top = (player.y / 100) * pitchHeight - MARKER_OFFSET_Y;
    return x >= left && x <= left + MARKER_WIDTH && y >= top && y <= top + MARKER_HEIGHT;
  });
  if (hits.length === 0) return null;
  return (hits.find((player) => player.playerId === selectedPlayerId) ?? hits[hits.length - 1]).playerId;
}

export function draggedPitchPercent(
  start: { x: number; y: number },
  delta: { x: number; y: number },
  pitch: { width: number; height: number },
) {
  if (pitch.width <= 0 || pitch.height <= 0) return null;
  if (Math.hypot(delta.x, delta.y) < DRAG_START_DISTANCE) return null;
  const nextX = Math.min(96, Math.max(4, Math.round((start.x + (delta.x / pitch.width) * 100) * 100) / 100));
  const nextY = Math.min(96, Math.max(4, Math.round((start.y + (delta.y / pitch.height) * 100) * 100) / 100));
  return { x: nextX, y: nextY };
}

export function createPitchDragGesture(
  scrollHandlerTag: number | null,
  refs: MutableRefObject<PitchDragRefs>,
  drag: MutableRefObject<PitchDragState>,
) {
  const gesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(DRAG_START_DISTANCE)
    .shouldCancelWhenOutside(false)
    .cancelsTouchesInView(false)
    .onTouchesDown((event: GestureTouchEvent) => {
      const touch = event.allTouches[0];
      const current = refs.current;
      if (!touch) {
        drag.current.playerId = null;
        return;
      }
      const playerId = playerIdAtPitchPoint(
        current.players,
        current.pitchWidth,
        current.pitchHeight,
        touch.x,
        touch.y,
        current.selectedPlayerId,
      );
      drag.current = {
        playerId,
        startX: 0,
        startY: 0,
        originX: touch.x,
        originY: touch.y,
      };
      if (!playerId) return;
      const player = current.players.find((item) => item.playerId === playerId);
      drag.current.startX = player?.x ?? 0;
      drag.current.startY = player?.y ?? 0;
      current.onSelectPlayer?.(playerId);
    })
    .onTouchesMove((event: GestureTouchEvent) => {
      const touch = event.allTouches[0];
      const playerId = drag.current.playerId;
      if (!touch || !playerId) return;
      const current = refs.current;
      const next = draggedPitchPercent(
        { x: drag.current.startX, y: drag.current.startY },
        { x: touch.x - drag.current.originX, y: touch.y - drag.current.originY },
        { width: current.pitchWidth, height: current.pitchHeight },
      );
      if (!next) return;
      current.onMovePlayer?.(playerId, next.x, next.y);
    })
    .onFinalize(() => {
      drag.current.playerId = null;
    });

  if (scrollHandlerTag != null) {
    const scrollGesture = { current: { handlerTag: scrollHandlerTag } } as RefObject<GestureType>;
    gesture.blocksExternalGesture(scrollGesture);
  }

  return gesture;
}

export function LineupPitch({
  players,
  jerseyUrl,
  interactive = false,
  selectedPlayerId,
  scrollHandlerTag = null,
  onSelectPlayer,
  onMovePlayer,
  onTapPitch,
}: LineupPitchProps) {
  const [size, setSize] = useState({ width: 300, height: 400 });
  const dragRefs = useRef<PitchDragRefs>({
    players,
    pitchWidth: size.width,
    pitchHeight: size.height,
    selectedPlayerId,
    onSelectPlayer,
    onMovePlayer,
  });
  dragRefs.current = {
    players,
    pitchWidth: size.width,
    pitchHeight: size.height,
    selectedPlayerId,
    onSelectPlayer,
    onMovePlayer,
  };
  const dragState = useRef<PitchDragState>({
    playerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });
  const pan = useMemo(
    () => createPitchDragGesture(scrollHandlerTag, dragRefs, dragState),
    [scrollHandlerTag],
  );

  function handleLayout(event: LayoutChangeEvent) {
    const w = event.nativeEvent.layout.width;
    if (w > 0) setSize({ width: w, height: Math.round(w / PITCH_ASPECT) });
  }

  const pitch = (
    <View
      collapsable={false}
      testID="lineup-pitch"
      style={[styles.pitchWrap, { height: size.height }]}
      onLayout={handleLayout}
    >
      <Svg width="100%" height="100%" viewBox="0 0 300 400" style={StyleSheet.absoluteFill}>
        {/* Pitch grass stripes */}
        <Rect x={0} y={0} width={300} height={400} rx={12} fill="#1b7a3d" />
        <Rect x={0} y={40} width={300} height={40} fill="#1f8744" />
        <Rect x={0} y={120} width={300} height={40} fill="#1f8744" />
        <Rect x={0} y={200} width={300} height={40} fill="#1f8744" />
        <Rect x={0} y={280} width={300} height={40} fill="#1f8744" />
        <Rect x={0} y={360} width={300} height={40} fill="#1f8744" />

        {/* Outer boundary */}
        <Rect x={14} y={14} width={272} height={372} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
        {/* Halfway line & center circle */}
        <Line x1={14} y1={200} x2={286} y2={200} stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
        <Circle cx={150} cy={200} r={38} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
        <Circle cx={150} cy={200} r={3} fill="rgba(255,255,255,0.9)" />

        {/* Top penalty box & 6-yard box */}
        <Rect x={68} y={14} width={164} height={58} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
        <Rect x={108} y={14} width={84} height={22} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
        <Path d="M 118 72 A 36 36 0 0 0 182 72" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />

        {/* Bottom penalty box & 6-yard box */}
        <Rect x={68} y={328} width={164} height={58} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
        <Rect x={108} y={364} width={84} height={22} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
        <Path d="M 118 328 A 36 36 0 0 1 182 328" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={2} />
      </Svg>

      {interactive && onTapPitch ? (
        <Pressable
          style={[StyleSheet.absoluteFill, styles.pitchTapLayer]}
          onPress={(e) => {
            const { locationX, locationY } = e.nativeEvent;
            if (size.width <= 0 || size.height <= 0) return;
            const x = Math.min(95, Math.max(5, Math.round((locationX / size.width) * 10000) / 100));
            const y = Math.min(95, Math.max(5, Math.round((locationY / size.height) * 10000) / 100));
            onTapPitch(x, y);
          }}
        />
      ) : null}

      {players.map((player) => (
        <PitchMarker
          key={player.playerId}
          player={player}
          jerseyUrl={jerseyUrl}
          pitchWidth={size.width}
          pitchHeight={size.height}
          selected={selectedPlayerId === player.playerId}
        />
      ))}
    </View>
  );

  if (!interactive) return pitch;
  return <GestureDetector gesture={pan}>{pitch}</GestureDetector>;
}

function PitchMarker({
  player,
  jerseyUrl,
  pitchWidth,
  pitchHeight,
  selected,
}: {
  player: LineupPlayer;
  jerseyUrl?: string | null;
  pitchWidth: number;
  pitchHeight: number;
  selected: boolean;
}) {
  const { colors } = useTheme();
  const left = (player.x / 100) * pitchWidth - MARKER_OFFSET_X;
  const top = (player.y / 100) * pitchHeight - MARKER_OFFSET_Y;
  const isGk = player.position === "Goalkeeper";

  return (
    <View
      style={[
        styles.marker,
        { left, top, zIndex: selected ? 3 : 2 },
        selected ? { transform: [{ scale: 1.08 }] } : null,
      ]}
    >
      {jerseyUrl ? (
        <View style={styles.jerseyWrap}>
          <Image
            source={{ uri: jerseyUrl }}
            style={styles.jerseyOnly}
            resizeMode="contain"
            accessibilityLabel={`${player.name} jersey`}
          />
          {player.shirtNumber != null ? (
            <View style={[styles.numberChip, { backgroundColor: colors.primary }]}>
              <Text style={styles.numberChipText}>{player.shirtNumber}</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: isGk ? "#f59e0b" : colors.primary,
              borderColor: selected ? "#fde047" : "#ffffff",
              borderWidth: selected ? 3 : 2,
            },
          ]}
        >
          <Text style={styles.shirtNum}>{player.shirtNumber ?? "•"}</Text>
        </View>
      )}
      <View style={styles.nameTag}>
        <Text style={styles.nameText} numberOfLines={1}>
          {player.name}
        </Text>
      </View>
    </View>
  );
}

export function LineupPreviewModal({
  visible,
  title,
  lineup,
  onClose,
}: {
  visible: boolean;
  title: string;
  lineup: MatchLineup | null | undefined;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  return (
    <ModalSheet visible={visible} title={title} onClose={onClose}>
      {lineup && lineup.players.length > 0 ? (
        <View style={{ gap: 12 }}>
          <LineupPitch players={lineup.players} jerseyUrl={lineup.jerseyUrl} />
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
            {lineup.players.length} player(s) selected
          </Text>
        </View>
      ) : (
        <Text style={{ color: colors.inkMuted, fontSize: 14 }}>No lineup saved for this match yet.</Text>
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  pitchWrap: {
    width: "100%",
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
  },
  pitchTapLayer: {
    zIndex: 0,
  },
  marker: {
    position: "absolute",
    width: MARKER_WIDTH,
    alignItems: "center",
    gap: 2,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  jerseyWrap: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  jerseyOnly: {
    width: 40,
    height: 40,
  },
  numberChip: {
    position: "absolute",
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  numberChipText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  shirtNum: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 13,
    textShadowColor: "rgba(0,0,0,0.7)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  nameTag: {
    backgroundColor: "rgba(0,0,0,0.72)",
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    maxWidth: 64,
  },
  nameText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "600",
  },
});
