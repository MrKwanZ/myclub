import { canonicalPosition, effectivePlayerStatus, localISODate, queryRosterRows, rosterAttendanceMark } from "@myclub/shared";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { isoFromDb, utcDate } from "../../dates";
import type { PrismaService } from "../../prisma/prisma.service";

export const dashboardPlayersQuery = z.object({
  offset: z.coerce.number().int().min(0).max(2147483647).default(0),
  limit: z.coerce.number().int().min(1).max(10).default(10),
  column: z.enum(["name", "position", "shirtNumber", "status", "attendance"]).default("shirtNumber"),
  direction: z.enum(["ascending", "descending"]).default("ascending"),
});

export type DashboardPlayersQuery = z.infer<typeof dashboardPlayersQuery>;

function marks(rows: { status: string }[]) {
  return rows.slice().reverse().map(({ status }) => rosterAttendanceMark(status, true)!);
}

export async function dashboardPlayers(
  prisma: PrismaService,
  clubId: string,
  { offset, limit, column, direction }: DashboardPlayersQuery,
) {
  const now = new Date();
  const today = localISODate(now);
  const date = utcDate(today);
  const recent = {
    where: {
      clubId,
      event: { OR: [{ date: { lt: date } }, { date, startTime: { lte: now.toTimeString().slice(0, 5) } }] },
    },
    orderBy: [{ event: { date: "desc" } }, { event: { startTime: "desc" } }, { eventId: "desc" }],
    take: 5,
    select: { status: true },
  } satisfies Prisma.AttendanceFindManyArgs;

  // The common shirt-number order can page directly on the database index.
  // Other columns need the roster's natural text ordering or derived sort keys.
  const byNumber = column === "shirtNumber";
  const withMarks = byNumber || column === "attendance";
  const order = direction === "ascending" ? "asc" : "desc";
  const rows = await prisma.player.findMany({
    where: { clubId },
    ...(byNumber ? {
      skip: offset,
      take: limit + 1,
      orderBy: [{ shirtNumber: { sort: order, nulls: "last" } }, { name: "asc" }, { id: order }],
    } : {}),
    select: {
      id: true, name: true, position: true, shirtNumber: true, status: true,
      leaveStart: true, leaveEnd: true, statusBeforeLeave: true, injuryArea: true, expectedReturnDate: true,
      attendances: withMarks ? recent : false,
    },
  });
  const players = rows.map((row) => ({
    id: row.id,
    name: row.name,
    position: canonicalPosition(row.position),
    shirtNumber: row.shirtNumber,
    status: effectivePlayerStatus({
      ...row,
      leaveStart: row.leaveStart && isoFromDb(row.leaveStart),
      leaveEnd: row.leaveEnd && isoFromDb(row.leaveEnd),
      expectedReturnDate: row.expectedReturnDate && isoFromDb(row.expectedReturnDate),
    }, today),
    recentAttendance: withMarks ? marks(row.attendances) : [],
  }));
  const ordered = byNumber ? players : queryRosterRows(
    players,
    { search: "", name: "", positions: [], shirtNumber: "", statuses: [] },
    { column, direction },
  ).slice(offset);
  const page = ordered.slice(0, limit);
  if (!withMarks && page.length) {
    const attendance = await prisma.player.findMany({
      where: { clubId, id: { in: page.map((player) => player.id) } },
      select: { id: true, attendances: recent },
    });
    const byId = new Map(attendance.map((row) => [row.id, marks(row.attendances)]));
    for (const player of page) player.recentAttendance = byId.get(player.id) ?? [];
  }
  return { players: page, hasMore: ordered.length > limit };
}
