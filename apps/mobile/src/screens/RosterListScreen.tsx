import {
  canonicalPosition,
  effectivePlayerStatus,
  playerPositions,
  playerStatuses,
  playerStatusLabel,
  playerWriteSchema,
  queryRosterRows,
  type ColumnSort,
  type Player,
  type PlayerStatus,
} from "@myclub/shared";
import { Plus, Upload } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { CsvImportModal } from "../components/CsvImportModal";
import { useSession } from "../session";
import { useTheme } from "../theme";
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Field,
  ModalSheet,
  OptionChips,
  Pill,
  SearchSortBar,
  SkeletonBlock,
} from "../ui";

export function RosterListScreen({ onSelectPlayer }: { onSelectPlayer?: (playerId: string) => void }) {
  const session = useSession();
  const { colors } = useTheme();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [positions, setPositions] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [sort, setSort] = useState<ColumnSort>({ column: "shirtNumber", direction: "ascending" });

  const [createOpen, setCreateOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Create player form state
  const [name, setName] = useState("");
  const [position, setPosition] = useState<string>("Midfielder");
  const [shirtNumber, setShirtNumber] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<PlayerStatus>("active");
  const [injuryArea, setInjuryArea] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [goals, setGoals] = useState("0");
  const [assists, setAssists] = useState("0");
  const [saves, setSaves] = useState("0");

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const res = await api.players(session.token, session.clubId);
    setPlayers(res.players);
  }, [session.token, session.clubId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    load()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load roster."))
      .finally(() => setLoading(false));
  }, [load]);

  function resetForm() {
    setName("");
    setPosition("Midfielder");
    setShirtNumber("");
    setContact("");
    setStatus("active");
    setInjuryArea("");
    setExpectedReturnDate("");
    setLeaveStart("");
    setLeaveEnd("");
    setGoals("0");
    setAssists("0");
    setSaves("0");
    setFormError(null);
  }

  async function onCreatePlayer() {
    if (!session.token || !session.clubId) return;
    setFormError(null);
    const parsedShirt = shirtNumber.trim() === "" ? null : Number(shirtNumber.trim());
    const candidate = {
      name,
      position,
      shirtNumber: parsedShirt,
      contact,
      status,
      goals: Number(goals || 0),
      assists: Number(assists || 0),
      saves: Number(saves || 0),
      injuryArea: status === "injured" ? injuryArea : "",
      expectedReturnDate: status === "injured" && expectedReturnDate.trim() ? expectedReturnDate.trim() : null,
      leaveStart: status === "left" && leaveStart.trim() ? leaveStart.trim() : null,
      leaveEnd: status === "left" && leaveEnd.trim() ? leaveEnd.trim() : null,
    };

    const checked = playerWriteSchema.safeParse(candidate);
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check player fields.");
      return;
    }

    setPending(true);
    try {
      await api.createPlayer(session.token, session.clubId, checked.data);
      setCreateOpen(false);
      resetForm();
      await load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not add player.");
    } finally {
      setPending(false);
    }
  }

  function toggleSort(column: string) {
    setSort((curr) =>
      curr.column === column
        ? { column, direction: curr.direction === "ascending" ? "descending" : "ascending" }
        : { column, direction: "ascending" },
    );
  }

  function toggleFilter(list: string[], value: string, setter: (next: string[]) => void) {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  const rosterPlayers = useMemo(
    () => players.map((player) => ({ ...player, status: effectivePlayerStatus(player) })),
    [players],
  );
  const rows = useMemo(
    () =>
      queryRosterRows(
        rosterPlayers,
        { search, name: "", positions, shirtNumber: "", statuses },
        sort,
      ),
    [rosterPlayers, search, positions, statuses, sort],
  );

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
      <View style={styles.spread}>
        <Text style={[styles.title, { color: colors.ink }]}>Roster ({rows.length})</Text>
        <View style={styles.row}>
          <Button
            label="Import"
            kind="utility"
            compact
            icon={<Upload size={14} color={colors.ink} />}
            onPress={() => setCsvOpen(true)}
          />
          <Button
            label="Add"
            compact
            icon={<Plus size={15} color={colors.onPrimary} />}
            onPress={() => {
              resetForm();
              setCreateOpen(true);
            }}
          />
        </View>
      </View>

      {error ? <Banner text={error} /> : null}

      <SearchSortBar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search player name…"
        sortColumn={sort.column}
        sortDirection={sort.direction}
        onSortChange={toggleSort}
        sortOptions={[
          { column: "shirtNumber", label: "No." },
          { column: "name", label: "Name" },
          { column: "position", label: "Position" },
          { column: "status", label: "Status" },
        ]}
      />

      <OptionChips
        multi
        options={playerPositions.map((p) => ({ value: p, label: p }))}
        selectedValues={positions}
        onToggleMulti={(p) => toggleFilter(positions, p, setPositions)}
      />

      <OptionChips
        multi
        options={playerStatuses.map((s) => ({ value: s, label: playerStatusLabel(s) }))}
        selectedValues={statuses}
        onToggleMulti={(s) => toggleFilter(statuses, s, setStatuses)}
      />

      {loading && players.length === 0 ? (
        <>
          <SkeletonBlock height={82} />
          <SkeletonBlock height={82} />
        </>
      ) : rows.length === 0 ? (
        <EmptyState title="No players match" subtitle="Add a player or adjust your filters." />
      ) : (
        rows.map((player) => (
          <Card
            key={player.id}
            onPress={onSelectPlayer ? () => onSelectPlayer(player.id) : undefined}
          >
            <View style={styles.spread}>
              <View style={styles.playerLeft}>
                <View style={[styles.shirtBadge, { backgroundColor: colors.primarySoft, borderColor: colors.hairline }]}>
                  <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 15 }}>
                    {player.shirtNumber != null ? `#${player.shirtNumber}` : "—"}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>{player.name}</Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
                    {canonicalPosition(player.position) || "No position"}
                    {player.contact ? ` · ${player.contact}` : ""}
                  </Text>
                </View>
              </View>
              <Pill text={playerStatusLabel(player.status)} tone={player.status} />
            </View>
            <View style={styles.spread}>
              <Text style={{ color: colors.inkSecondary, fontSize: 12 }}>
                G: {player.goals} · A: {player.assists} · Mins: {player.playedMinutes}
              </Text>
              {player.recentAttendance && player.recentAttendance.length > 0 ? (
                <View style={styles.formRow}>
                  {player.recentAttendance.map((mark, i) => (
                    <View
                      key={i}
                      style={[
                        styles.formDot,
                        { backgroundColor: mark === "S" ? colors.green : colors.danger },
                      ]}
                    >
                      <Text style={styles.formDotText}>{mark}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={createOpen}
        title="Add Player"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setCreateOpen(false)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Saving…" : "Add Player"}
              disabled={pending}
              onPress={() => void onCreatePlayer()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {formError ? <Banner text={formError} /> : null}
        <Field label="Player Name" value={name} onChangeText={setName} placeholder="Jordan Lee" />
        <OptionChips
          label="Position"
          value={position}
          onChange={setPosition}
          options={playerPositions.map((p) => ({ value: p, label: p }))}
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Shirt No." value={shirtNumber} onChangeText={setShirtNumber} keyboardType="number-pad" placeholder="10" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Contact" value={contact} onChangeText={setContact} keyboardType="phone-pad" placeholder="555-0199" />
          </View>
        </View>
        <OptionChips
          label="Status"
          value={status}
          onChange={setStatus}
          options={playerStatuses.map((s) => ({ value: s, label: playerStatusLabel(s) }))}
        />
        {status === "injured" ? (
          <>
            <Field label="Injury Area" value={injuryArea} onChangeText={setInjuryArea} placeholder="Ankle sprain" />
            <Field
              label="Expected Return Date (YYYY-MM-DD)"
              value={expectedReturnDate}
              onChangeText={setExpectedReturnDate}
              placeholder="2026-12-28"
            />
          </>
        ) : null}
        {status === "left" ? (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Leave Start" value={leaveStart} onChangeText={setLeaveStart} placeholder="YYYY-MM-DD" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Leave End" value={leaveEnd} onChangeText={setLeaveEnd} placeholder="YYYY-MM-DD" />
            </View>
          </View>
        ) : null}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Goals" value={goals} onChangeText={setGoals} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Assists" value={assists} onChangeText={setAssists} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Saves" value={saves} onChangeText={setSaves} keyboardType="number-pad" />
          </View>
        </View>
      </ModalSheet>

      <CsvImportModal
        visible={csvOpen}
        kind="roster"
        onClose={() => setCsvOpen(false)}
        onImported={() => void load()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  playerLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  shirtBadge: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  formRow: { flexDirection: "row", gap: 4 },
  formDot: { width: 18, height: 18, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  formDotText: { color: "#ffffff", fontSize: 10, fontWeight: "700" },
});
