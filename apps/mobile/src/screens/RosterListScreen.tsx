import {
  canonicalPosition,
  csvImportBlocked,
  effectivePlayerStatus,
  parseClubCsv,
  playerPositions,
  playerStatuses,
  playerStatusLabel,
  playerWriteSchema,
  queryRosterRows,
  rosterImportRows,
  type ColumnSort,
  type Player,
  type PlayerStatus,
  type RosterFilters,
  type RosterImportMatch,
} from "@myclub/shared";
import { Label, TagGroup } from "heroui-native";
import { Plus, SlidersHorizontal, Upload } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { DataTable, DatePickerField, DateRangeField, NumberField } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, ConfirmDialog, Field, ModalSheet, OptionChips, Pill, SearchSortBar, SkeletonBlock } from "../ui";
import { pickCsvText } from "../utils/files";

const emptyFilters: RosterFilters = {
  search: "",
  name: "",
  positions: [],
  shirtNumber: "",
  statuses: [],
};

type DraftFilters = Omit<RosterFilters, "search">;

const sortColumns = [
  { id: "shirtNumber", label: "No." },
  { id: "name", label: "Name" },
  { id: "position", label: "Position" },
  { id: "status", label: "Status" },
] as const;

function fieldMessages(issues: { path: PropertyKey[]; message: string }[]) {
  const messages: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !messages[key]) messages[key] = issue.message;
  }
  return messages;
}

function selectedIds(keys: Iterable<string | number> | "all") {
  if (keys === "all") return [];
  return Array.from(keys, (key) => String(key));
}

function selectedId(keys: Iterable<string | number> | "all", fallback: string) {
  const ids = selectedIds(keys);
  return ids[0] ?? fallback;
}

export function RosterListScreen({ onSelectPlayer }: { onSelectPlayer?: (playerId: string) => void }) {
  const session = useSession();
  const { colors } = useTheme();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<RosterFilters>(emptyFilters);
  const [sort, setSort] = useState<ColumnSort>({ column: "shirtNumber", direction: "ascending" });
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<DraftFilters>({ name: "", positions: [], shirtNumber: "", statuses: [] });
  const [draftSort, setDraftSort] = useState<ColumnSort>(sort);

  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [duplicates, setDuplicates] = useState<RosterImportMatch[] | null>(null);
  const [pendingImport, setPendingImport] = useState<ReturnType<typeof parseClubCsv> | null>(null);

  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [shirtNumber, setShirtNumber] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<PlayerStatus | "">("");
  const [injuryArea, setInjuryArea] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [goals, setGoals] = useState("");
  const [assists, setAssists] = useState("");
  const [saves, setSaves] = useState("");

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
    setPosition("");
    setShirtNumber("");
    setContact("");
    setStatus("");
    setInjuryArea("");
    setExpectedReturnDate("");
    setLeaveStart("");
    setLeaveEnd("");
    setGoals("");
    setAssists("");
    setSaves("");
    setFormError(null);
    setFieldErrors({});
  }

  function clearField(key: string) {
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function onCreatePlayer() {
    if (!session.token || !session.clubId) return;
    setFormError(null);
    const parsedShirt = shirtNumber.trim() === "" ? null : Number(shirtNumber.trim());
    const isGoalkeeper = canonicalPosition(position) === "Goalkeeper";
    const candidate = {
      name,
      position,
      shirtNumber: parsedShirt,
      contact,
      ...(status ? { status } : {}),
      goals: Number(goals || 0),
      assists: Number(assists || 0),
      saves: isGoalkeeper ? Number(saves || 0) : 0,
      injuryArea: status === "injured" ? injuryArea : "",
      expectedReturnDate: status === "injured" && expectedReturnDate.trim() ? expectedReturnDate.trim() : null,
      leaveStart: status === "left" && leaveStart.trim() ? leaveStart.trim() : null,
      leaveEnd: status === "left" && leaveEnd.trim() ? leaveEnd.trim() : null,
    };

    const checked = playerWriteSchema.safeParse(candidate);
    if (!checked.success) {
      setFieldErrors(fieldMessages(checked.error.issues));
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

  async function submitImport(parsed: ReturnType<typeof parseClubCsv>, confirmedPlayerIds: string[] = []) {
    if (!session.token || !session.clubId) return;
    setPending(true);
    setError(null);
    try {
      const result = await api.importClubData(session.token, session.clubId, {
        players: rosterImportRows(parsed),
        confirmedPlayerIds,
      });
      if ("duplicatePlayers" in result) {
        setPendingImport(parsed);
        setDuplicates(result.duplicatePlayers);
        return;
      }
      setPendingImport(null);
      setDuplicates(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not import the CSV.");
    } finally {
      setPending(false);
    }
  }

  async function onImport() {
    setError(null);
    try {
      const picked = await pickCsvText();
      if (!picked) return;
      const parsed = parseClubCsv("roster", picked.text);
      if (parsed.fileError) {
        setError(parsed.fileError);
        return;
      }
      if (csvImportBlocked(parsed)) {
        setError("Fix the CSV rows before importing.");
        return;
      }
      await submitImport(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the CSV file.");
    }
  }

  function openFilters() {
    setDraft({
      name: filters.name,
      positions: filters.positions,
      shirtNumber: filters.shirtNumber,
      statuses: filters.statuses,
    });
    setDraftSort(sort);
    setFilterOpen(true);
  }

  const rosterPlayers = useMemo(
    () => players.map((player) => ({ ...player, status: effectivePlayerStatus(player) })),
    [players],
  );
  const rows = useMemo(() => queryRosterRows(rosterPlayers, filters, sort), [rosterPlayers, filters, sort]);
  const goalkeeper = canonicalPosition(position) === "Goalkeeper";

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvasSoft }}>
      <ScrollView
        style={{ flex: 1 }}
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
          <Text style={[styles.title, { color: colors.ink }]}>Roster</Text>
          <View style={styles.row}>
            <Button
              label="Filter"
              kind="utility"
              compact
              icon={<SlidersHorizontal size={16} color={colors.ink} />}
              onPress={openFilters}
            />
            <Button
              label="Import"
              kind="utility"
              compact
              icon={<Upload size={14} color={colors.ink} />}
              onPress={() => void onImport()}
            />
          </View>
        </View>

        {error ? <Banner text={error} /> : null}

        <SearchSortBar
          search={filters.search}
          onSearchChange={(search) => setFilters((current) => ({ ...current, search }))}
          placeholder="Search player name…"
        />

        {loading && players.length === 0 ? (
          <>
            <SkeletonBlock height={82} />
            <SkeletonBlock height={82} />
          </>
        ) : (
          <DataTable
            label="Roster"
            empty="No players match"
            columns={[
              { key: "name", label: "Player", width: 150 },
              { key: "position", label: "Position", width: 120 },
              { key: "shirt", label: "No.", width: 72 },
              { key: "status", label: "Status", width: 110 },
              { key: "attendance", label: "Attendance", width: 140 },
            ]}
            rows={rows.map((player) => ({
              key: player.id,
              onPress: onSelectPlayer ? () => onSelectPlayer(player.id) : undefined,
              cells: [
                player.name,
                canonicalPosition(player.position) || "–",
                player.shirtNumber ?? "–",
                <Pill key="status" text={playerStatusLabel(player.status)} tone={player.status} />,
                player.recentAttendance && player.recentAttendance.length > 0 ? (
                  <View key="marks" style={styles.formRow}>
                    {player.recentAttendance.map((mark, index) => (
                      <Pill key={index} text={mark} tone={mark === "S" ? "success" : "danger"} />
                    ))}
                  </View>
                ) : (
                  "–"
                ),
              ],
            }))}
          />
        )}
      </ScrollView>

      <View style={styles.fab}>
        <Button
          label="Add Player"
          icon={<Plus size={18} color={colors.onPrimary} />}
          onPress={() => {
            resetForm();
            setCreateOpen(true);
          }}
        />
      </View>

      <ModalSheet
        visible={filterOpen}
        title="Filter"
        onClose={() => setFilterOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setFilterOpen(false)} style={{ flex: 1 }} />
            <Button
              label="Apply Filter"
              onPress={() => {
                setFilters((current) => ({ ...current, ...draft }));
                setSort(draftSort);
                setFilterOpen(false);
              }}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        <Field label="Name" value={draft.name} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} />
        <View style={styles.tagBlock}>
          <Label>Position</Label>
          <TagGroup
            selectionMode="multiple"
            selectedKeys={new Set(draft.positions)}
            onSelectionChange={(keys) => setDraft((current) => ({ ...current, positions: selectedIds(keys) }))}
          >
            <TagGroup.List>
              {playerPositions.map((item) => (
                <TagGroup.Item key={item} id={item}>
                  {item}
                </TagGroup.Item>
              ))}
            </TagGroup.List>
          </TagGroup>
        </View>
        <Field
          label="Shirt Number"
          value={draft.shirtNumber}
          keyboardType="number-pad"
          onChangeText={(shirtNumber) => setDraft((current) => ({ ...current, shirtNumber }))}
        />
        <View style={styles.tagBlock}>
          <Label>Status</Label>
          <TagGroup
            selectionMode="multiple"
            selectedKeys={new Set(draft.statuses)}
            onSelectionChange={(keys) => setDraft((current) => ({ ...current, statuses: selectedIds(keys) }))}
          >
            <TagGroup.List>
              {playerStatuses.map((item) => (
                <TagGroup.Item key={item} id={item}>
                  {playerStatusLabel(item)}
                </TagGroup.Item>
              ))}
            </TagGroup.List>
          </TagGroup>
        </View>
        <View style={styles.tagBlock}>
          <Label>Sort</Label>
          <TagGroup
            selectionMode="single"
            selectedKeys={new Set([draftSort.column])}
            onSelectionChange={(keys) =>
              setDraftSort((current) => ({ ...current, column: selectedId(keys, current.column) }))
            }
          >
            <TagGroup.List>
              {sortColumns.map((item) => (
                <TagGroup.Item key={item.id} id={item.id}>
                  {item.label}
                </TagGroup.Item>
              ))}
            </TagGroup.List>
          </TagGroup>
        </View>
        <View style={styles.tagBlock}>
          <Label>Direction</Label>
          <TagGroup
            selectionMode="single"
            selectedKeys={new Set([draftSort.direction])}
            onSelectionChange={(keys) =>
              setDraftSort((current) => ({
                ...current,
                direction: selectedId(keys, current.direction) as ColumnSort["direction"],
              }))
            }
          >
            <TagGroup.List>
              <TagGroup.Item id="ascending">Ascending</TagGroup.Item>
              <TagGroup.Item id="descending">Descending</TagGroup.Item>
            </TagGroup.List>
          </TagGroup>
        </View>
      </ModalSheet>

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
        <Field
          label="Player Name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            clearField("name");
          }}
          placeholder="Jordan Lee"
          error={fieldErrors.name}
        />
        <OptionChips
          label="Position"
          value={position}
          onChange={setPosition}
          options={playerPositions.map((item) => ({ value: item, label: item }))}
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <NumberField label="Shirt No." value={shirtNumber} onChange={setShirtNumber} min={0} steppers={false} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Contact" value={contact} onChangeText={setContact} keyboardType="phone-pad" placeholder="555-0199" />
          </View>
        </View>
        <OptionChips
          label="Status"
          value={status}
          onChange={(next) => setStatus(next)}
          options={playerStatuses.map((item) => ({ value: item, label: playerStatusLabel(item) }))}
        />
        {status === "injured" ? (
          <>
            <Field
              label="Injury Area"
              value={injuryArea}
              onChangeText={(value) => {
                setInjuryArea(value);
                clearField("injuryArea");
              }}
              placeholder="Ankle sprain"
              error={fieldErrors.injuryArea}
            />
            <DatePickerField label="Expected Return Date" value={expectedReturnDate} onChange={setExpectedReturnDate} />
          </>
        ) : null}
        {status === "left" ? (
          <DateRangeField
            label="Leave"
            start={leaveStart}
            end={leaveEnd}
            onChange={({ start, end }) => {
              setLeaveStart(start);
              setLeaveEnd(end);
            }}
          />
        ) : null}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <NumberField label="Goals" value={goals} onChange={setGoals} min={0} steppers={false} />
          </View>
          <View style={{ flex: 1 }}>
            <NumberField label="Assists" value={assists} onChange={setAssists} min={0} steppers={false} />
          </View>
          {goalkeeper ? (
            <View style={{ flex: 1 }}>
              <NumberField label="Saves" value={saves} onChange={setSaves} min={0} steppers={false} />
            </View>
          ) : null}
        </View>
      </ModalSheet>

      <ConfirmDialog
        visible={Boolean(duplicates && duplicates.length > 0)}
        title="Update existing players?"
        message={
          duplicates
            ? `Matching player(s) already exist: ${duplicates
                .map((item) => `${item.name} (#${item.shirtNumber})`)
                .join(", ")}. Update their supplied fields and create new rows?`
            : ""
        }
        confirmLabel="Yes, update"
        cancelLabel="No"
        pending={pending}
        onCancel={() => {
          setDuplicates(null);
          setPendingImport(null);
        }}
        onConfirm={() => {
          const ids = (duplicates ?? []).map((item) => item.id);
          const parsed = pendingImport;
          setDuplicates(null);
          if (parsed) void submitImport(parsed, ids);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 96 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  formRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, maxWidth: "100%" },
  tagBlock: { gap: 8 },
  fab: { position: "absolute", right: 16, bottom: 16 },
});
