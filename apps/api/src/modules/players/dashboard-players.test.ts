import assert from "node:assert/strict";
import { test } from "node:test";
import type { PrismaService } from "../../prisma/prisma.service";
import { dashboardPlayers, dashboardPlayersQuery } from "./dashboard-players";

const rows = Array.from({ length: 21 }, (_, index) => ({
  id: String(index),
  name: `Player ${index}`,
  shirtNumber: index + 1,
  position: "GK",
  status: index === 20 ? "left" : "active",
  statusBeforeLeave: "injured",
  leaveStart: new Date("2000-01-01"),
  leaveEnd: new Date("2000-01-02"),
  expectedReturnDate: null,
  attendances: index === 20 ? [{ status: "absent" }, { status: "late" }] : [],
}));

const prisma = {
  player: {
    async findMany({ where, skip, take, select }: {
      where: { clubId: string; id?: { in: string[] } };
      skip?: number;
      take?: number;
      select: { attendances: false | { take: number } };
    }) {
      assert.equal(where.clubId, "club");
      if (select.attendances) assert.equal(select.attendances.take, 5);
      if (where.id) return rows.filter((row) => where.id?.in.includes(row.id));
      if (skip == null) return rows;
      assert.equal(take, 11);
      return rows.slice(skip, skip + take);
    },
  },
} as unknown as PrismaService;

test("dashboard pages return 10, 10, 1 players without overlap", async () => {
  const pages = await Promise.all(["0", "10", "20"].map((offset) =>
    dashboardPlayers(prisma, "club", dashboardPlayersQuery.parse({ offset })),
  ));
  assert.deepEqual(pages.map((page) => [page.players.length, page.hasMore]), [[10, true], [10, true], [1, false]]);
  assert.deepEqual(pages.flatMap((page) => page.players.map((player) => player.id)), rows.map((row) => row.id));
});

test("attendance, effective status and natural names sort across all pages", async () => {
  for (const column of ["attendance", "status", "name"]) {
    const page = await dashboardPlayers(prisma, "club", dashboardPlayersQuery.parse({ column, direction: "descending" }));
    assert.equal(page.players[0].id, "20");
    assert.equal(page.players[0].status, "injured");
    assert.deepEqual(page.players[0].recentAttendance, ["S", "A"]);
    assert.equal(page.players.length, 10);
    assert.equal(page.hasMore, true);
  }
});

test("rejects invalid offsets, oversized pages and unsupported sorts", () => {
  for (const input of [{ offset: -1 }, { limit: 11 }, { column: "contact" }, { direction: "down" }]) {
    assert.equal(dashboardPlayersQuery.safeParse(input).success, false);
  }
});
