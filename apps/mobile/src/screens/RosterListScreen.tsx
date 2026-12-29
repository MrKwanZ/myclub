import {
  canonicalPosition,
  csvImportBlocked,
  effectivePlayerStatus,
  parseClubCsv,
  playerPositions,
  playerStatuses,
  playerStatusLabel,
  queryRosterRows,
  rosterImportRows,
  type ColumnSort,
  type Player,
  type RosterFilters,
  type RosterImportMatch,
} from "@myclub/shared";
import { Label, TagGroup } from "heroui-native";
import { SlidersHorizontal, Upload } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { TablePager } from "../components/TablePager";
import { DataTable } from "../heroui-adapt";
import { useTablePage } from "../useTablePage";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, ConfirmDialog, Field, ModalSheet, Pill, SearchSortBar, SkeletonBlock } from "../ui";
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
  const { revision } = useCreateActions();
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

  const [pending, setPending] = useState(false);
  const [duplicates, setDuplicates] = useState<RosterImportMatch[] | null>(null);
  const [pendingImport, setPendingImport] = useState<ReturnType<typeof parseClubCsv> | null>(null);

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
  }, [load, revision]);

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
  const page = useTablePage(rows);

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
            rows={page.rows.map((player) => ({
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
        {loading && players.length === 0 ? null : (
          <TablePager
            page={page.page}
            totalPages={page.totalPages}
            start={page.start}
            end={page.end}
            total={page.total}
            noun="players"
            onPageChange={page.setPage}
          />
        )}
      </ScrollView>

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
});
