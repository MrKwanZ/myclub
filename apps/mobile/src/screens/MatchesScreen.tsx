import {
  eventPatchSchema,
  eventSummary,
  eventTypeLabel,
  formatEventWhen,
  type ClubEvent,
} from "@myclub/shared";
import { Edit2, Users } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { LineupPreviewModal } from "../components/LineupPitch";
import { NumberField } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Field,
  ModalSheet,
  Pill,
  SegmentedControl,
} from "../ui";

export function MatchesScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<"upcoming" | "finished">("upcoming");
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [previewEvent, setPreviewEvent] = useState<ClubEvent | null>(null);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [opponent, setOpponent] = useState("");
  const [scoreFor, setScoreFor] = useState("");
  const [scoreAgainst, setScoreAgainst] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const query: Record<string, string> = filter === "upcoming" ? { upcoming: "1" } : { finished: "1" };
    const res = await api.events(session.token, session.clubId, query);
    setEvents(res.events.filter((e) => e.type === "match" || e.type === "friendly"));
  }, [session.token, session.clubId, filter]);

  useEffect(() => {
    setError(null);
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load matches."));
  }, [load]);

  function openScoreModal(event: ClubEvent) {
    setEditing(event);
    setOpponent(event.opponent ?? "");
    setScoreFor(event.scoreFor != null ? String(event.scoreFor) : "");
    setScoreAgainst(event.scoreAgainst != null ? String(event.scoreAgainst) : "");
    setModalError(null);
  }

  async function saveScore() {
    if (!session.token || !session.clubId || !editing) return;
    setModalError(null);
    const payload = {
      opponent: opponent.trim() || null,
      scoreFor: scoreFor.trim() === "" ? null : Number(scoreFor.trim()),
      scoreAgainst: scoreAgainst.trim() === "" ? null : Number(scoreAgainst.trim()),
    };
    const checked = eventPatchSchema.safeParse(payload);
    if (!checked.success) {
      setModalError(checked.error.issues[0]?.message ?? "Check the score inputs.");
      return;
    }
    setPending(true);
    try {
      await api.updateEvent(session.token, session.clubId, editing.id, checked.data);
      setEditing(null);
      await load();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Could not save score.");
    } finally {
      setPending(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Text style={[styles.title, { color: colors.ink }]}>Matches</Text>
      <SegmentedControl
        value={filter}
        onChange={setFilter}
        options={[
          { value: "upcoming", label: "Upcoming" },
          { value: "finished", label: "Finished" },
        ]}
      />
      {error ? <Banner text={error} /> : null}

      {events.length === 0 ? (
        <EmptyState
          title={`No ${filter} matches`}
          subtitle="Matches and friendlies scheduled in Calendar will appear here."
        />
      ) : (
        events.map((event) => (
          <Card key={event.id}>
            <View style={styles.spread}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>
                  {event.name || eventSummary(event)}
                </Text>
                <Text style={{ color: colors.inkSecondary, fontSize: 13 }}>
                  {formatEventWhen(event.date, event.startTime)} · {event.location}
                </Text>
                {event.opponent ? (
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>vs {event.opponent}</Text>
                ) : null}
              </View>
              <Pill text={eventTypeLabel(event.type)} tone={event.type} />
            </View>

            {event.scoreFor != null && event.scoreAgainst != null ? (
              <Pill
                text={`${event.scoreFor} – ${event.scoreAgainst}${event.result ? ` · ${event.result.toUpperCase()}` : ""}`}
                tone={event.result ?? undefined}
              />
            ) : null}

            <View style={styles.row}>
              <Button
                label="Record Score"
                kind="utility"
                compact
                icon={<Edit2 size={14} color={colors.ink} />}
                onPress={() => openScoreModal(event)}
              />
              {event.lineup ? (
                <Button
                  label="Lineup"
                  kind="ghost"
                  compact
                  icon={<Users size={14} color={colors.primary} />}
                  onPress={() => setPreviewEvent(event)}
                />
              ) : null}
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={Boolean(editing)}
        title="Record Match Score"
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setEditing(null)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Saving…" : "Save Score"}
              disabled={pending}
              onPress={() => void saveScore()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {modalError ? <Banner text={modalError} /> : null}
        <Field label="Opponent" value={opponent} onChangeText={setOpponent} />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <NumberField label="Score For" value={scoreFor} onChange={setScoreFor} min={0} />
          </View>
          <View style={{ flex: 1 }}>
            <NumberField label="Score Against" value={scoreAgainst} onChange={setScoreAgainst} min={0} />
          </View>
        </View>
      </ModalSheet>

      <LineupPreviewModal
        visible={Boolean(previewEvent)}
        title={previewEvent ? `Lineup · ${previewEvent.name || eventSummary(previewEvent)}` : "Matchday Lineup"}
        lineup={previewEvent?.lineup}
        onClose={() => setPreviewEvent(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
});
