import {
  type AdminUserRow,
  canonicalPosition,
  compareClubName,
  type InventoryItem,
  type InventoryType,
  type PlayerStatus,
} from "@myclub/shared";
import { BadRequestException } from "@nestjs/common";
import type { Event } from "@prisma/client";
import { isoFromDb, utcDate } from "../../dates";
import type { PrismaService } from "../../prisma/prisma.service";
import { eventDto } from "../../rules";

export function queryDate(value: string | undefined) {
  if (!value) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException("Use a date as YYYY-MM-DD.");
  }
  return utcDate(value);
}

export function clubDto(club: {
  id: string;
  name: string;
  description: string;
  goals: string;
  logoUrl: string;
  jerseys?: string[];
  attendanceAlertEnabled: boolean;
  attendanceAlertPercent: number | null;
}) {
  return {
    id: club.id,
    name: club.name,
    description: club.description,
    goals: club.goals,
    logoUrl: club.logoUrl,
    jerseys: club.jerseys ?? [],
    attendanceAlertEnabled: club.attendanceAlertEnabled,
    attendanceAlertPercent: club.attendanceAlertPercent,
  };
}

export async function publicUser(prisma: PrismaService, userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      contact: true,
      memberships: {
        orderBy: { createdAt: "asc" },
        select: { clubId: true, role: true, club: { select: { id: true, name: true, logoUrl: true } } },
      },
    },
  });
  const isAdmin = user.memberships.some((membership) => membership.role === "admin");
  const clubs = isAdmin
    ? (
        await prisma.club.findMany({
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      ).map((club) => ({ ...club, logoUrl: "" }))
    : user.memberships.map((membership) => membership.club);
  return { ...user, isAdmin, clubs };
}

export function playerJson(player: {
  id: string;
  name: string;
  position: string;
  shirtNumber: number | null;
  contact: string;
  status: string;
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  playedMinutes: number;
  saves: number;
  comments: string;
  performanceGoals: string;
  injuryArea: string;
  expectedReturnDate: Date | null;
  leaveStart: Date | null;
  leaveEnd: Date | null;
  statusBeforeLeave: string | null;
  userId: string | null;
  user?: { email: string } | null;
}) {
  return {
    id: player.id,
    name: player.name,
    position: canonicalPosition(player.position),
    shirtNumber: player.shirtNumber,
    contact: player.contact,
    status: player.status as PlayerStatus,
    goals: player.goals,
    assists: player.assists,
    yellowCards: player.yellowCards,
    redCards: player.redCards,
    playedMinutes: player.playedMinutes,
    saves: player.saves,
    comments: player.comments,
    performanceGoals: player.performanceGoals,
    injuryArea: player.injuryArea,
    expectedReturnDate: player.expectedReturnDate ? isoFromDb(player.expectedReturnDate) : null,
    leaveStart: player.leaveStart ? isoFromDb(player.leaveStart) : null,
    leaveEnd: player.leaveEnd ? isoFromDb(player.leaveEnd) : null,
    statusBeforeLeave: player.statusBeforeLeave,
    userId: player.userId,
    accountEmail: player.user?.email ?? null,
  };
}

export async function playerDto(prisma: PrismaService, playerId: string) {
  const player = await prisma.player.findUniqueOrThrow({
    where: { id: playerId },
    include: { user: { select: { email: true } } },
  });
  return playerJson(player);
}

export async function withPlayerAttendance(
  prisma: PrismaService,
  clubId: string,
  userId: string,
  events: Event[],
) {
  const player = await prisma.player.findFirst({ where: { clubId, userId }, select: { id: true } });
  if (!player) {
    return { playerLinked: false, events: events.map((event) => eventDto(event, null)) };
  }
  const marks = await prisma.attendance.findMany({
    where: { clubId, playerId: player.id, eventId: { in: events.map((event) => event.id) } },
    select: { eventId: true, status: true, recordedBy: true },
  });
  const byEvent = new Map(marks.map((mark) => [mark.eventId, mark]));
  return {
    playerLinked: true,
    events: events.map((event) => {
      const mark = byEvent.get(event.id);
      return eventDto(event, mark ? { status: mark.status, recordedBy: mark.recordedBy } : null);
    }),
  };
}

export function notificationDto(row: {
  id: string;
  clubId: string | null;
  title: string;
  description: string;
  variant: string;
  kind: string;
  eventDate: Date | null;
  createdAt: Date;
}) {
  return {
    id: row.id,
    clubId: row.clubId,
    title: row.title,
    description: row.description,
    variant: row.variant,
    kind: row.kind,
    eventDate: row.eventDate ? isoFromDb(row.eventDate) : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function inventoryDto(row: {
  id: string;
  item: string;
  type: string;
  quantity: number;
  notes: string;
}): InventoryItem {
  return {
    id: row.id,
    item: row.item,
    type: row.type as InventoryType,
    quantity: row.quantity,
    notes: row.notes,
  };
}

export function adminUserRows(
  users: Array<{
    id: string;
    email: string;
    name: string;
    createdAt: Date;
    lastLoginAt: Date | null;
    memberships: Array<{ id: string; role: string; clubId: string; club: { name: string } }>;
  }>,
): AdminUserRow[] {
  const rows: AdminUserRow[] = [];
  for (const user of users) {
    const base = {
      userId: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    };
    if (user.memberships.length === 0) {
      rows.push({ ...base, id: user.id, membershipId: null, role: "", clubId: "", clubName: "" });
      continue;
    }
    for (const membership of user.memberships) {
      rows.push({
        ...base,
        id: membership.id,
        membershipId: membership.id,
        role: membership.role,
        clubId: membership.clubId,
        clubName: membership.club.name,
      });
    }
  }
  rows.sort((a, b) => compareClubName(a.clubName, b.clubName) || compareClubName(a.name, b.name));
  return rows;
}
