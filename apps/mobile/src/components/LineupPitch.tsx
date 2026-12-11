import type { LineupPlayer, MatchLineup } from "@myclub/shared";
import { useMemo, useRef, useState } from "react";
import {
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import { useTheme } from "../theme";
import { ModalSheet } from "../ui";

const PITCH_ASPECT = 3 / 4; // width / height = 0.75 (portrait soccer pitch)

export interface LineupPitchProps {
  players: LineupPlayer[];
  jerseyUrl?: string | null;
  interactive?: boolean;
  selectedPlayerId?: string | null;
  onSelectPlayer?: (playerId: string) => void;
  onMovePlayer?: (playerId: string, x: number, y: number) => void;
  onTapPitch?: (x: number, y: number) => void;
}

export function LineupPitch({
  players,
  jerseyUrl,
  interactive = false,
  selectedPlayerId,
  onSelectPlayer,
  onMovePlayer,
  onTapPitch,
}: LineupPitchProps) {
  const [size, setSize] = useState({ width: 300, height: 400 });

  function handleLayout(event: LayoutChangeEvent) {
    const w = event.nativeEvent.layout.width;
    if (w > 0) setSize({ width: w, height: Math.round(w / PITCH_ASPECT) });
  }

  return (
    <View style={[styles.pitchWrap, { height: size.height }]} onLayout={handleLayout}>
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
          style={StyleSheet.absoluteFill}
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
          interactive={interactive}
          selected={selectedPlayerId === player.playerId}
          onSelect={() => onSelectPlayer?.(player.playerId)}
          onMove={(x, y) => onMovePlayer?.(player.playerId, x, y)}
        />
      ))}
    </View>
  );
}

function PitchMarker({
  player,
  jerseyUrl,
  pitchWidth,
  pitchHeight,
  interactive,
  selected,
  onSelect,
  onMove,
}: {
  player: LineupPlayer;
  jerseyUrl?: string | null;
  pitchWidth: number;
  pitchHeight: number;
  interactive: boolean;
  selected: boolean;
  onSelect: () => void;
  onMove: (x: number, y: number) => void;
}) {
  const { colors } = useTheme();
  const startRef = useRef({ x: player.x, y: player.y });
  const latestPos = useRef({ x: player.x, y: player.y });
  latestPos.current = { x: player.x, y: player.y };
  const pitchRef = useRef({ w: pitchWidth, h: pitchHeight });
  pitchRef.current = { w: pitchWidth, h: pitchHeight };
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => interactive,
        onMoveShouldSetPanResponder: (_, gesture) =>
          interactive && (Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3),
        onPanResponderGrant: () => {
          startRef.current = { ...latestPos.current };
          onSelectRef.current();
        },
        onPanResponderMove: (_, gesture) => {
          const { w, h } = pitchRef.current;
          if (w <= 0 || h <= 0) return;
          const nextX = Math.min(96, Math.max(4, Math.round((startRef.current.x + (gesture.dx / w) * 100) * 100) / 100));
          const nextY = Math.min(96, Math.max(4, Math.round((startRef.current.y + (gesture.dy / h) * 100) * 100) / 100));
          onMoveRef.current(nextX, nextY);
        },
      }),
    [interactive],
  );

  const left = (player.x / 100) * pitchWidth - 32;
  const top = (player.y / 100) * pitchHeight - 28;
  const isGk = player.position === "Goalkeeper";

  return (
    <View
      {...(interactive ? panResponder.panHandlers : {})}
      style={[
        styles.marker,
        { left, top },
        selected ? { transform: [{ scale: 1.08 }] } : null,
      ]}
    >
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
        {jerseyUrl ? (
          <Image source={{ uri: jerseyUrl }} style={styles.jerseyImg} resizeMode="contain" />
        ) : null}
        <Text style={styles.shirtNum}>{player.shirtNumber ?? "•"}</Text>
      </View>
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
  marker: {
    position: "absolute",
    width: 64,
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
  jerseyImg: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.75,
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
