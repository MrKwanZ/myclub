"use client";

import { Button, Chip, Link, Spinner, Table } from "@heroui/react";
import { playerStatusLabel, type ColumnSort } from "@myclub/shared";
import { useEffect, useState } from "react";
import { api, type DashboardPlayer } from "@/lib/api";
import { onTableSort, SortableColumn } from "./TableControls";
import styles from "./DashboardPlayersTable.module.css";

type Props = { token: string; clubId: string };

export function DashboardPlayersTable({ token, clubId }: Props) {
  const [sort, setSort] = useState<ColumnSort>({ column: "shirtNumber", direction: "ascending" });
  return (
    <PlayersPage
      key={`${clubId}:${sort.column}:${sort.direction}`}
      token={token}
      clubId={clubId}
      sort={sort}
      setSort={setSort}
    />
  );
}

function PlayersPage({ token, clubId, sort, setSort }: Props & {
  sort: ColumnSort;
  setSort: (sort: ColumnSort) => void;
}) {
  const [players, setPlayers] = useState<DashboardPlayer[]>([]);
  const [offset, setOffset] = useState(0);
  const [phase, setPhase] = useState<"loading" | "ready" | "done" | "error">("loading");

  useEffect(() => {
    if (phase !== "loading") return;
    const controller = new AbortController();
    const { signal } = controller;
    // Strict Mode cleans up the first mount before this microtask starts.
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const page = await api.dashboardPlayers(token, clubId, offset, sort, signal);
        if (signal.aborted) return;
        setPlayers((previous) => {
          const seen = new Set(previous.map((player) => player.id));
          return [...previous, ...page.players.filter((player) => !seen.has(player.id))];
        });
        setOffset(offset + page.players.length);
        setPhase(page.hasMore && page.players.length ? "ready" : "done");
      } catch {
        if (!signal.aborted) setPhase("error");
      }
    });
    return () => controller.abort();
  }, [token, clubId, offset, sort, phase]);

  return (
    <>
      <Table>
        <Table.ScrollContainer
          className={styles.scroll}
          data-testid="dashboard-players-scroll"
          onScroll={({ currentTarget }) => {
            const { scrollTop, clientHeight, scrollHeight } = currentTarget;
            if (phase === "ready" && scrollTop > 0 && scrollHeight - clientHeight - scrollTop <= 1) {
              setPhase("loading");
            }
          }}
        >
          <Table.Content
            aria-label="Players"
            aria-busy={phase === "loading"}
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
            <Table.Body
              items={players}
              renderEmptyState={() => phase === "done" ? "No players yet." : null}
            >
              {(player) => (
                <Table.Row id={player.id} data-testid="dashboard-player-row">
                  <Table.Cell><Link href={`/roster/${player.id}`}>{player.name}</Link></Table.Cell>
                  <Table.Cell>{player.position || "–"}</Table.Cell>
                  <Table.Cell>{player.shirtNumber ?? "–"}</Table.Cell>
                  <Table.Cell>
                    <Chip
                      color={player.status === "injured" ? "warning" : player.status === "left" ? "danger" : "success"}
                      size="sm"
                      variant="soft"
                    >
                      {playerStatusLabel(player.status)}
                    </Chip>
                  </Table.Cell>
                  <Table.Cell>
                    <div className="row">
                      {player.recentAttendance?.length ? player.recentAttendance.map((mark, index) => (
                        <Chip
                          key={index}
                          aria-label={mark === "S" ? "Present" : "Absent"}
                          color={mark === "S" ? "success" : "danger"}
                          size="sm"
                          variant="primary"
                        >
                          {mark}
                        </Chip>
                      )) : <span className="muted">–</span>}
                    </div>
                  </Table.Cell>
                </Table.Row>
              )}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      {phase === "loading" && <Spinner aria-label="Loading players" size="sm" />}
      {phase === "error" && (
        <div role="alert" className="row">
          Could not load players.
          <Button size="sm" onPress={() => setPhase("loading")}>Retry</Button>
        </div>
      )}
    </>
  );
}
