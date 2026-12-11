"use client";

import { ImportCreateAction } from "@/components/ImportCreateAction";
import { NotificationCentre } from "@/components/NotificationCentre";
import { TableSkeleton } from "@/components/PageSkeletons";
import { PlayerFormModal } from "@/components/PlayerFormModal";
import {
  onTableSort,
  RosterFilterButton,
  SortableColumn,
  TableToolbar,
} from "@/components/TableControls";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { usePagedRows } from "@/lib/usePagedRows";
import {
  canonicalPosition,
  effectivePlayerStatus,
  managesClub,
  playerStatusLabel,
  queryRosterRows,
  type ColumnSort,
  type Player,
  type RosterFilters,
} from "@myclub/shared";
import { UserRoundPlus } from "lucide-react";
import { Chip, Link, Spinner, Table } from "@heroui/react";
import { useCallback, useEffect, useMemo, useState } from "react";

const emptyRosterFilters: RosterFilters = {
  search: "",
  name: "",
  positions: [],
  shirtNumber: "",
  statuses: [],
};

function rosterFiltersActive(filters: RosterFilters) {
  return (
    filters.search.trim() !== "" ||
    filters.name.trim() !== "" ||
    filters.shirtNumber.trim() !== "" ||
    filters.positions.length > 0 ||
    filters.statuses.length > 0
  );
}

function statusColor(status: string): "success" | "warning" | "danger" {
  if (status === "injured") return "warning";
  if (status === "left") return "danger";
  return "success";
}

export default function RosterPage() {
  const session = useSession();
  const [players, setPlayers] = useState<Player[]>([]);
  const [filters, setFilters] = useState<RosterFilters>(emptyRosterFilters);
  const [sort, setSort] = useState<ColumnSort>({ column: "shirtNumber", direction: "ascending" });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rosterPlayers = useMemo(
    () => players.map((player) => ({ ...player, status: effectivePlayerStatus(player) })),
    [players],
  );
  const ordered = useMemo(() => queryRosterRows(rosterPlayers, filters, sort), [rosterPlayers, filters, sort]);
  const page = usePagedRows(ordered, 10);
  const filtering = rosterFiltersActive(filters);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const result = await api.players(session.token, session.clubId);
    setPlayers(result.players);
  }, [session.token, session.clubId]);

  useEffect(() => {
    if (session.status !== "in" || !managesClub(session.role)) return;
    let cancelled = false;
    load().catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the roster.");
    });
    return () => {
      cancelled = true;
    };
  }, [session.status, session.role, load]);

  return (
    <>
      <div className="page-heading">
        <div className="page-title">
          <h1>Roster</h1>
        </div>
        <div className="page-actions">
          <NotificationCentre />
          <ImportCreateAction
            kind="roster"
            icon={UserRoundPlus}
            label="Create Player"
            onCreate={() => setCreating(true)}
            onImported={load}
          />
        </div>
      </div>
      {error ? <p className="banner">{error}</p> : null}
      <TableToolbar
        placeholder="Search for player…"
        search={filters.search}
        onSearchChange={(search) => setFilters((current) => ({ ...current, search }))}
      >
        <RosterFilterButton filters={filters} onChange={setFilters} />
      </TableToolbar>
      {!filtering && page.loading && page.rows.length === 0 ? (
        <TableSkeleton columns={5} rows={6} label="Loading players" />
      ) : (
        <Table>
          <Table.ScrollContainer>
            <Table.Content
              aria-label="Roster"
              sortDescriptor={sort}
              onSortChange={(descriptor) => onTableSort(descriptor, setSort)}
            >
              <Table.Header>
                <SortableColumn id="name" label="Player" isRowHeader />
                <SortableColumn id="position" label="Position" />
                <SortableColumn id="shirtNumber" label="No." />
                <SortableColumn id="status" label="Status" />
                <SortableColumn id="attendance" label="Attendance" />
              </Table.Header>
              <Table.Body>
                {page.rows.length === 0 ? (
                  <Table.Row>
                    <Table.Cell>{filtering ? "No players match." : "No players yet."}</Table.Cell>
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                  </Table.Row>
                ) : (
                  page.rows.map((player) => (
                    <Table.Row key={player.id}>
                      <Table.Cell>
                        <Link href={`/roster/${player.id}`}>{player.name}</Link>
                      </Table.Cell>
                      <Table.Cell>{canonicalPosition(player.position) || "–"}</Table.Cell>
                      <Table.Cell>{player.shirtNumber ?? "–"}</Table.Cell>
                      <Table.Cell>
                        <Chip color={statusColor(player.status)} size="sm" variant="soft">
                          {playerStatusLabel(player.status)}
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="row">
                          {(player.recentAttendance ?? []).length === 0 ? (
                            <span className="muted">–</span>
                          ) : (
                            player.recentAttendance?.map((mark, index) => (
                              <Chip
                                key={`${player.id}-${index}`}
                                aria-label={mark === "S" ? "Present" : "Absent"}
                                color={mark === "S" ? "success" : "danger"}
                                size="sm"
                                variant="primary"
                              >
                                {mark}
                              </Chip>
                            ))
                          )}
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))
                )}
                {page.hasMore ? (
                  <Table.LoadMore isLoading={page.loading} onLoadMore={page.loadMore}>
                    <Table.LoadMoreContent>
                      <Spinner size="sm" />
                    </Table.LoadMoreContent>
                  </Table.LoadMore>
                ) : null}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}
      <PlayerFormModal
        editor={creating ? "create" : null}
        token={session.token}
        clubId={session.clubId}
        onClose={() => setCreating(false)}
        onSaved={load}
      />
    </>
  );
}
