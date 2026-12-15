import {
  canonicalPosition,
  eventSummary,
  formatEventWhen,
  layoutLineupPlayers,
  LINEUP_MAX_PLAYERS,
  lineupWriteSchema,
  normalizeLineupPosition,
  validateLineupAddition,
  type ClubEvent,
  type Player,
  type PositionedLineupPlayer,
} from "@myclub/shared";
import * as Sharing from "expo-sharing";
import { Download, RotateCcw, Save } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ScrollView as GestureScrollView, type NativeGesture } from "react-native-gesture-handler";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import { ApiError, api } from "../api";
import { LineupPitch } from "../components/LineupPitch";
import { useSession } from "../session";
import { useTheme } from "../theme";
import {
  Banner,
  Button,
  Card,
  EmptyState,
  LoadingView,
  ModalSheet,
  Pill,
} from "../ui";

function sortRosterPlayers(a: Player, b: Player) {
  if (a.shirtNumber == null && b.shirtNumber != null) return 1;
  if (a.shirtNumber != null && b.shirtNumber == null) return -1;
  if (a.shirtNumber != null && b.shirtNumber != null && a.shirtNumber !== b.shirtNumber) {
    return a.shirtNumber - b.shirtNumber;
  }
  return a.name.localeCompare(b.name);
}

export function LineupScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const pitchShotRef = useRef<ViewShotRef | null>(null);

  const [players, setPlayers] = useState<Player[]>([]);
  const [jerseys, setJerseys] = useState<string[]>([]);
  const [selectedJersey, setSelectedJersey] = useState<string | null>(null);
  const [lineupPlayers, setLineupPlayers] = useState<PositionedLineupPlayer[]>([]);
  const [selectedPitchPlayerId, setSelectedPitchPlayerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [saveOpen, setSaveOpen] = useState(false);
  const [matches, setMatches] = useState<ClubEvent[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [savePending, setSavePending] = useState(false);
  const [exportPending, setExportPending] = useState(false);
  const [scrollHandlerTag, setScrollHandlerTag] = useState<number | null>(null);
  const rememberScrollGesture = useCallback((gesture: NativeGesture) => {
    setScrollHandlerTag((current) => (current === gesture.handlerTag ? current : gesture.handlerTag));
  }, []);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const [playersRes, clubRes] = await Promise.all([
      api.players(session.token, session.clubId),
      api.club(session.token, session.clubId),
    ]);
    setPlayers([...playersRes.players].sort(sortRosterPlayers));
    setJerseys(clubRes.club.jerseys ?? []);
  }, [session.token, session.clubId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    load()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load lineup data."))
      .finally(() => setLoading(false));
  }, [load]);

  const selectedIds = useMemo(() => new Set(lineupPlayers.map((p) => p.playerId)), [lineupPlayers]);

  function togglePlayer(player: Player) {
    setError(null);
    setNotice(null);
    if (selectedIds.has(player.id)) {
      const next = lineupPlayers.filter((p) => p.playerId !== player.id);
      if (selectedPitchPlayerId === player.id) setSelectedPitchPlayerId(null);
      setLineupPlayers(layoutLineupPlayers(next));
      return;
    }

    const err = validateLineupAddition(lineupPlayers, player);
    if (err) {
      setError(err);
      return;
    }

    const added: PositionedLineupPlayer = {
      playerId: player.id,
      name: player.name,
      shirtNumber: player.shirtNumber,
      position: normalizeLineupPosition(player.position),
      x: 50,
      y: 50,
      dragged: false,
    };
    setLineupPlayers(layoutLineupPlayers([...lineupPlayers, added]));
  }

  function onMovePlayer(playerId: string, x: number, y: number) {
    setLineupPlayers((curr) =>
      curr.map((p) => (p.playerId === playerId ? { ...p, x, y, dragged: true } : p)),
    );
  }

  function onTapPitch(x: number, y: number) {
    if (!selectedPitchPlayerId) return;
    onMovePlayer(selectedPitchPlayerId, x, y);
  }

  function onResetPositions() {
    setError(null);
    setSelectedPitchPlayerId(null);
    setLineupPlayers((curr) => layoutLineupPlayers(curr.map((p) => ({ ...p, dragged: false }))));
  }

  async function onExportPng() {
    setError(null);
    setNotice(null);
    if (lineupPlayers.length === 0) {
      setError("Select at least one player before exporting.");
      return;
    }
    setExportPending(true);
    try {
      const uri = await pitchShotRef.current?.capture?.();
      if (!uri) throw new Error("Could not capture lineup image.");
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share Matchday Lineup" });
      } else {
        setNotice(`Lineup image captured at ${uri}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export PNG.");
    } finally {
      setExportPending(false);
    }
  }

  async function openSaveModal() {
    if (!session.token || !session.clubId) return;
    setError(null);
    const checked = lineupWriteSchema.safeParse({
      jerseyUrl: selectedJersey,
      players: lineupPlayers.map(({ dragged: _dragged, ...rest }) => rest),
    });
    if (!checked.success) {
      setError(checked.error.issues[0]?.message ?? "Select at least one player.");
      return;
    }
    setSaveOpen(true);
    try {
      const res = await api.events(session.token, session.clubId, { upcoming: "1" });
      const eligible = res.events.filter((e) => e.type === "match" || e.type === "friendly");
      setMatches(eligible);
      setSelectedMatchId(eligible[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load upcoming matches.");
    }
  }

  async function confirmSaveToMatch() {
    if (!session.token || !session.clubId || !selectedMatchId) return;
    const payload = lineupWriteSchema.parse({
      jerseyUrl: selectedJersey,
      players: lineupPlayers.map(({ dragged: _dragged, ...rest }) => rest),
    });
    setSavePending(true);
    try {
      await api.saveEventLineup(session.token, session.clubId, selectedMatchId, payload);
      setSaveOpen(false);
      setNotice("Lineup saved to matchday event.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save lineup.");
    } finally {
      setSavePending(false);
    }
  }

  if (loading) return <LoadingView label="Loading lineup builder…" />;

  return (
    <GestureScrollView
      testID="lineup-screen-scroll"
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      delaysChildPressedState={false}
      disallowInterruption={false}
      onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER={rememberScrollGesture}
    >
      <View style={styles.spread}>
        <View>
          <Text style={[styles.title, { color: colors.ink }]}>Lineup Builder</Text>
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
            {lineupPlayers.length}/{LINEUP_MAX_PLAYERS} selected · Drag players or tap player then tap pitch
          </Text>
        </View>
      </View>

      {error ? <Banner text={error} /> : null}
      {notice ? <Banner text={notice} ok /> : null}

      <ViewShot ref={pitchShotRef} options={{ format: "png", quality: 1 }}>
        <LineupPitch
          players={lineupPlayers}
          jerseyUrl={selectedJersey}
          interactive
          selectedPlayerId={selectedPitchPlayerId}
          onSelectPlayer={(id) =>
            setSelectedPitchPlayerId((curr) => (curr === id ? null : id))
          }
          scrollHandlerTag={scrollHandlerTag}
          onMovePlayer={onMovePlayer}
          onTapPitch={onTapPitch}
        />
      </ViewShot>

      <View style={styles.row}>
        <Button
          label="Reset"
          kind="utility"
          compact
          iconPlacement="leading"
          icon={<RotateCcw size={14} color={colors.ink} />}
          onPress={onResetPositions}
          style={{ flex: 1 }}
        />
        <Button
          label={exportPending ? "Exporting…" : "Export PNG"}
          kind="utility"
          compact
          disabled={exportPending}
          iconPlacement="leading"
          icon={<Download size={14} color={colors.ink} />}
          onPress={() => void onExportPng()}
          style={{ flex: 1 }}
        />
        <Button
          label="Save"
          compact
          iconPlacement="leading"
          icon={<Save size={14} color={colors.onPrimary} />}
          onPress={() => void openSaveModal()}
          style={{ flex: 1 }}
        />
      </View>

      {jerseys.length > 0 ? (
        <Card>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "700" }}>Club Jersey</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.jerseyRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedJersey(null)}
              style={[
                styles.jerseyOpt,
                {
                  borderColor: selectedJersey == null ? colors.primary : colors.hairline,
                  backgroundColor: colors.canvasSoft,
                },
              ]}
            >
              <Text style={{ color: colors.inkMuted, fontSize: 11, fontWeight: "600" }}>Default</Text>
            </Pressable>
            {jerseys.map((uri, idx) => (
              <Pressable
                key={`j-${idx}`}
                accessibilityRole="button"
                onPress={() => setSelectedJersey(uri)}
                style={[
                  styles.jerseyOpt,
                  {
                    borderColor: selectedJersey === uri ? colors.primary : colors.hairline,
                    backgroundColor: colors.canvas,
                  },
                ]}
              >
                <Image source={{ uri }} style={styles.jerseyImg} resizeMode="contain" />
              </Pressable>
            ))}
          </ScrollView>
        </Card>
      ) : null}

      <Card>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>
          Select Squad Players ({lineupPlayers.length}/{LINEUP_MAX_PLAYERS})
        </Text>
        {players.length === 0 ? (
          <EmptyState title="No players available" subtitle="Add players in Roster first." />
        ) : (
          players.map((player) => {
            const active = selectedIds.has(player.id);
            return (
              <Pressable
                key={player.id}
                accessibilityRole="button"
                onPress={() => togglePlayer(player)}
                style={[
                  styles.playerRow,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.canvas,
                    borderColor: active ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <Text style={{ color: colors.ink, fontWeight: "700", width: 36 }}>
                  {player.shirtNumber != null ? `#${player.shirtNumber}` : "—"}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 14 }}>{player.name}</Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                    {canonicalPosition(player.position) || "Midfielder"}
                  </Text>
                </View>
                <Pill text={active ? "Selected" : "Add"} tone={active ? "primary" : undefined} />
              </Pressable>
            );
          })
        )}
      </Card>

      <ModalSheet
        visible={saveOpen}
        title="Save Lineup to Matchday"
        onClose={() => setSaveOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setSaveOpen(false)} style={{ flex: 1 }} />
            <Button
              label={savePending ? "Saving…" : "Save Lineup"}
              disabled={savePending || !selectedMatchId}
              onPress={() => void confirmSaveToMatch()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {matches.length === 0 ? (
          <EmptyState
            title="No upcoming matches or friendlies"
            subtitle="Schedule a match or friendly in Calendar first."
          />
        ) : (
          matches.map((match) => {
            const active = match.id === selectedMatchId;
            return (
              <Card
                key={match.id}
                onPress={() => setSelectedMatchId(match.id)}
                style={{ borderColor: active ? colors.primary : colors.hairline }}
              >
                <View style={styles.spread}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 15 }}>
                      {match.name || eventSummary(match)}
                    </Text>
                    <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                      {formatEventWhen(match.date, match.startTime)} · {match.location}
                    </Text>
                  </View>
                  <Pill text={active ? "Selected" : match.type} tone={active ? "primary" : match.type} />
                </View>
              </Card>
            );
          })
        )}
      </ModalSheet>
    </GestureScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  jerseyRow: { gap: 10 },
  jerseyOpt: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
  },
  jerseyImg: { width: "100%", height: "100%" },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderRadius: 10,
  },
});
