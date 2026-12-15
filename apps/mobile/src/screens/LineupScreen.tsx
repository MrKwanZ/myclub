import {
  canonicalPosition,
  eventSummary,
  formatEventWhen,
  emptyLineupBoardMessage,
  LINEUP_MAX_PLAYERS,
  lineupWriteSchema,
  type ClubEvent,
  type Player,
  type PositionedLineupPlayer,
} from "@myclub/shared";
import { useFocusEffect } from "@react-navigation/native";
import * as Sharing from "expo-sharing";
import { ListGroup, Menu } from "heroui-native";
import { Calendar, Check, Image as ImageIcon, RotateCcw, Save, SlidersHorizontal } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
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
  ConfirmDialog,
  EmptyState,
  BottomSheetPanel,
  LoadingView,
  ModalSheet,
  Pill,
} from "../ui";
import {
  initialLineupBoard,
  lineupPlayerListMaxHeight,
  lineupResetsOnFocus,
  selectLineupPlayers,
} from "./lineupBoard";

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
  const { height: windowHeight } = useWindowDimensions();
  const pitchShotRef = useRef<ViewShotRef | null>(null);
  const hasFocused = useRef(false);

  const [players, setPlayers] = useState<Player[]>([]);
  const [jerseys, setJerseys] = useState<string[]>([]);
  const [selectedJersey, setSelectedJersey] = useState<string | null>(null);
  const [lineupPlayers, setLineupPlayers] = useState<PositionedLineupPlayer[]>([]);
  const [selectedPitchPlayerId, setSelectedPitchPlayerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const [saveOpen, setSaveOpen] = useState(false);
  const [matches, setMatches] = useState<ClubEvent[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [savePending, setSavePending] = useState(false);
  const [exportPending, setExportPending] = useState(false);
  const [scrollHandlerTag, setScrollHandlerTag] = useState<number | null>(null);
  const rememberScrollGesture = useCallback((gesture: NativeGesture) => {
    setScrollHandlerTag((current) => (current === gesture.handlerTag ? current : gesture.handlerTag));
  }, []);

  const clearBoard = useCallback(() => {
    const initial = initialLineupBoard();
    setLineupPlayers(initial.lineupPlayers);
    setSelectedJersey(initial.selectedJersey);
    setSelectedPitchPlayerId(initial.selectedPitchPlayerId);
    setError(null);
    setNotice(null);
    setSaveOpen(false);
    setOptionsOpen(false);
    setResetOpen(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (lineupResetsOnFocus(hasFocused.current)) clearBoard();
      hasFocused.current = true;
    }, [clearBoard]),
  );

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

  function onPlayerSelectionChange(nextIds: string[]) {
    setNotice(null);
    const result = selectLineupPlayers(players, lineupPlayers, nextIds);
    setError(result.error);
    setLineupPlayers(result.players);
    if (selectedPitchPlayerId && !result.players.some((item) => item.playerId === selectedPitchPlayerId)) {
      setSelectedPitchPlayerId(null);
    }
  }

  function toggleListedPlayer(playerId: string) {
    const next = new Set(selectedIds);
    if (next.has(playerId)) next.delete(playerId);
    else next.add(playerId);
    onPlayerSelectionChange([...next]);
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

  function confirmReset() {
    setLineupPlayers([]);
    setSelectedPitchPlayerId(null);
    setError(null);
    setResetOpen(false);
  }

  async function onExportPng() {
    setNotice(null);
    const emptyBoard = emptyLineupBoardMessage(lineupPlayers.length);
    if (emptyBoard) {
      setError(emptyBoard);
      return;
    }
    setError(null);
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
    const emptyBoard = emptyLineupBoardMessage(lineupPlayers.length);
    if (emptyBoard) {
      setError(emptyBoard);
      return;
    }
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
      clearBoard();
      setNotice("Lineup saved to matchday event.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save lineup.");
    } finally {
      setSavePending(false);
    }
  }

  if (loading) return <LoadingView label="Loading lineup builder…" />;

  const listMaxHeight = lineupPlayerListMaxHeight(windowHeight);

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
        <View style={styles.flex}>
          <Text style={[styles.title, { color: colors.ink }]}>Lineup Builder</Text>
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
            {lineupPlayers.length}/{LINEUP_MAX_PLAYERS} selected · Drag players or tap player then tap pitch
          </Text>
        </View>
        <Button
          label="Lineup options"
          kind="utility"
          compact
          icon={<SlidersHorizontal size={16} color={colors.ink} />}
          onPress={() => setOptionsOpen(true)}
        />
      </View>

      {error && !optionsOpen ? <Banner text={error} /> : null}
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
        <View style={styles.actionSlot}>
          <Button
            label="Reset"
            kind="utility"
            compact
            iconPlacement="leading"
            icon={<RotateCcw size={14} color={colors.ink} />}
            onPress={() => setResetOpen(true)}
            style={styles.actionButton}
          />
        </View>
        <View style={styles.actionSlot}>
          <Menu style={styles.actionButton}>
            <Menu.Trigger asChild>
              <Button
                label="Save"
                compact
                iconPlacement="leading"
                icon={<Save size={14} color={colors.onPrimary} />}
                onPress={() => undefined}
                style={styles.actionButton}
              />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Overlay />
              <Menu.Content
                presentation="popover"
                placement="top"
                avoidCollisions={false}
                width={280}
                accessibilityLabel="Save lineup"
              >
              <Menu.Item accessibilityLabel="As matchday lineup" onPress={() => void openSaveModal()}>
                <Calendar size={16} color={colors.ink} />
                <Menu.ItemTitle>As matchday lineup</Menu.ItemTitle>
              </Menu.Item>
              <Menu.Item
                accessibilityLabel="As image"
                onPress={() => void onExportPng()}
                isDisabled={exportPending}
              >
                <ImageIcon size={16} color={colors.ink} />
                <Menu.ItemTitle>{exportPending ? "Saving image…" : "As image"}</Menu.ItemTitle>
              </Menu.Item>
            </Menu.Content>
            </Menu.Portal>
          </Menu>
        </View>
      </View>

      <BottomSheetPanel
        visible={optionsOpen}
        title="Jersey and players"
        onClose={() => setOptionsOpen(false)}
        footer={
          <Button label="Done" onPress={() => setOptionsOpen(false)} style={{ flex: 1 }} />
        }
      >
        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "700" }}>Jersey</Text>
        {jerseys.length === 0 ? (
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>No jerseys uploaded yet.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.jerseyRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Default"
              accessibilityState={{ selected: selectedJersey == null }}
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
                accessibilityLabel={`Jersey ${idx + 1}`}
                accessibilityState={{ selected: selectedJersey === uri }}
                onPress={() => setSelectedJersey((current) => (current === uri ? null : uri))}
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
        )}

        <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "700" }}>Player</Text>
        {error ? <Banner text={error} /> : null}
        {players.length === 0 ? (
          <EmptyState title="No players in the club yet." subtitle="Add players in Roster first." />
        ) : (
          <ScrollView
            style={{ maxHeight: listMaxHeight }}
            accessibilityLabel="Player"
            nestedScrollEnabled
          >
            <ListGroup
              accessibilityLabel="Player"
              style={error ? { borderColor: colors.danger, borderWidth: 1, borderRadius: 12 } : undefined}
            >
              {players.map((player) => {
                const selected = selectedIds.has(player.id);
                const label = `${player.shirtNumber != null ? `#${player.shirtNumber} ` : ""}${player.name}`;
                return (
                  <ListGroup.Item
                    key={player.id}
                    accessibilityLabel={player.name}
                    accessibilityState={{ selected }}
                    onPress={() => toggleListedPlayer(player.id)}
                  >
                    <ListGroup.ItemContent>
                      <ListGroup.ItemTitle>{label}</ListGroup.ItemTitle>
                      <ListGroup.ItemDescription>
                        {canonicalPosition(player.position) || "Midfielder"}
                      </ListGroup.ItemDescription>
                    </ListGroup.ItemContent>
                    <ListGroup.ItemSuffix>
                      {selected ? <Check size={16} color={colors.primary} /> : null}
                    </ListGroup.ItemSuffix>
                  </ListGroup.Item>
                );
              })}
            </ListGroup>
          </ScrollView>
        )}
      </BottomSheetPanel>

      <ConfirmDialog
        visible={resetOpen}
        title="Reset lineup"
        message="Remove every player from the board and clear the player list?"
        confirmLabel="Clear the board"
        onConfirm={confirmReset}
        onCancel={() => setResetOpen(false)}
      />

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
  flex: { flex: 1 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "stretch" },
  actionSlot: { flex: 1 },
  actionButton: { width: "100%" },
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
});

