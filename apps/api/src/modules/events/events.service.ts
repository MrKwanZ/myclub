import {
  attendancePercentage,
  canonicalPosition,
  type eventPatchSchema,
  eventTypes,
  type EventWrite,
  type lineupWriteSchema,
  effectivePlayerStatus,
  localISODate,
  managerAttendanceSchema,
  managesClub,
  playerRsvpSchema,
} from "@myclub/shared";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { z } from "zod";
import { queryDate, withPlayerAttendance } from "../../common/mappers/dto.mappers";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { ClubMembership } from "../../common/types/request";
import { isoFromDb, todayUtc, utcDate } from "../../dates";
import { PrismaService } from "../../prisma/prisma.service";
import { eventDto, normalizeEvent, syncEventAttendance } from "../../rules";

export type EventPatchBody = z.infer<typeof eventPatchSchema>;
export type LineupWriteBody = z.infer<typeof lineupWriteSchema>;

@Injectable()
export class EventsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listEvents(
    clubId: string,
    userId: string,
    membership: ClubMembership,
    query: { from?: string; to?: string; upcoming?: string; finished?: string; type?: string },
  ) {
    const from = queryDate(query.from);
    const to = queryDate(query.to);
    const upcoming = query.upcoming === "1";
    const finished = query.finished === "1";
    const type = query.type;
    const today = todayUtc();

    const events = await this.prisma.event.findMany({
      where: {
        clubId,
        ...(typeof type === "string" && (eventTypes as readonly string[]).includes(type)
          ? { type }
          : {}),
        ...(from || to
          ? {
              date: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
        ...(upcoming
          ? {
              date: { gte: today },
              OR: [
                { type: { in: ["training", "leisure", "friendly"] } },
                { type: "match", result: null },
              ],
            }
          : {}),
        ...(finished ? { type: "match", result: { not: null } } : {}),
      },
      orderBy: upcoming
        ? [{ date: "asc" }, { startTime: "asc" }]
        : [{ date: "desc" }, { startTime: "desc" }],
      take: 500,
    });

    if (membership.role === "player") {
      return withPlayerAttendance(this.prisma, clubId, userId, events);
    }
    return { events: events.map((event) => eventDto(event)) };
  }

  async createEvent(clubId: string, body: EventWrite) {
    const normalized = normalizeEvent({
      type: body.type,
      opponent: body.opponent ?? null,
      scoreFor: body.scoreFor ?? null,
      scoreAgainst: body.scoreAgainst ?? null,
      result: null,
    });
    const event = await this.prisma.event.create({
      data: {
        clubId,
        type: normalized.type,
        name: body.name,
        date: utcDate(body.date),
        startTime: body.startTime,
        location: body.location,
        notes: body.notes,
        opponent: normalized.opponent,
        scoreFor: normalized.scoreFor,
        scoreAgainst: normalized.scoreAgainst,
        result: normalized.result,
      },
    });
    await syncEventAttendance(event.id, clubId, this.prisma);
    return { event: eventDto(event) };
  }

  async updateEvent(clubId: string, eventId: string, body: EventPatchBody) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, clubId },
    });
    if (!existing) throw new NotFoundException("Event not found.");

    const normalized = normalizeEvent({
      type: body.type ?? existing.type,
      opponent: body.opponent !== undefined ? body.opponent : existing.opponent,
      scoreFor: body.scoreFor !== undefined ? body.scoreFor : existing.scoreFor,
      scoreAgainst: body.scoreAgainst !== undefined ? body.scoreAgainst : existing.scoreAgainst,
      result: existing.result,
    });
    const event = await this.prisma.event.update({
      where: { id: existing.id },
      data: {
        type: normalized.type,
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.date ? { date: utcDate(body.date) } : {}),
        ...(body.startTime ? { startTime: body.startTime } : {}),
        ...(body.location ? { location: body.location } : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
        opponent: normalized.opponent,
        scoreFor: normalized.scoreFor,
        scoreAgainst: normalized.scoreAgainst,
        result: normalized.result,
      },
    });
    await syncEventAttendance(event.id, clubId, this.prisma);
    return { event: eventDto(event) };
  }

  async deleteEvent(clubId: string, eventId: string) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, clubId },
    });
    if (!existing) throw new NotFoundException("Event not found.");
    await this.prisma.event.delete({ where: { id: existing.id } });
    return { ok: true as const };
  }

  async updateLineup(clubId: string, eventId: string, body: LineupWriteBody) {
    const existing = await this.prisma.event.findFirst({
      where: { id: eventId, clubId },
    });
    if (!existing) throw new NotFoundException("Event not found.");
    if (existing.type !== "match" && existing.type !== "friendly") {
      throw new BadRequestException("Lineup can only be attached to a match or friendly.");
    }
    const playerIds = body.players.map((player) => player.playerId);
    const validPlayers = await this.prisma.player.count({
      where: { clubId, id: { in: playerIds } },
    });
    if (validPlayers !== playerIds.length) {
      throw new BadRequestException("One or more selected players do not belong to this club.");
    }
    const event = await this.prisma.event.update({
      where: { id: existing.id },
      data: {
        lineup: {
          jerseyUrl: body.jerseyUrl ?? null,
          players: body.players,
        },
      },
    });
    return { event: eventDto(event) };
  }

  async getEventAttendance(clubId: string, eventId: string, userId: string, membership: ClubMembership) {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, clubId },
    });
    if (!event) throw new NotFoundException("Event not found.");
    await syncEventAttendance(event.id, clubId, this.prisma);

    if (membership.role === "player") {
      const player = await this.prisma.player.findFirst({ where: { clubId, userId } });
      if (!player) return { attendance: null, playerLinked: false };
      const row = await this.prisma.attendance.findUnique({
        where: { playerId_eventId: { playerId: player.id, eventId: event.id } },
      });
      return {
        playerLinked: true,
        attendance: row
          ? { id: row.id, playerId: player.id, status: row.status, recordedBy: row.recordedBy }
          : null,
      };
    }

    if (!managesClub(membership.role)) {
      throw new ForbiddenException("Only a manager can do that.");
    }

    const rows = await this.prisma.attendance.findMany({
      where: { eventId: event.id, clubId },
      include: { player: { select: { name: true, shirtNumber: true, status: true } } },
    });
    rows.sort((a, b) => a.player.name.localeCompare(b.player.name));
    return {
      attendance: rows.map((row) => ({
        id: row.id,
        playerId: row.playerId,
        playerName: row.player.name,
        shirtNumber: row.player.shirtNumber,
        playerStatus: row.player.status,
        status: row.status,
        recordedBy: row.recordedBy,
      })),
    };
  }

  async updateEventAttendance(
    clubId: string,
    eventId: string,
    userId: string,
    membership: ClubMembership,
    raw: unknown,
  ) {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, clubId },
    });
    if (!event) throw new NotFoundException("Event not found.");

    if (membership.role === "player") {
      if (raw && typeof raw === "object" && "playerId" in raw) {
        throw new ForbiddenException("Players can only reply for themselves.");
      }
      const body = new ZodValidationPipe(playerRsvpSchema).transform(raw);
      const player = await this.prisma.player.findFirst({ where: { clubId, userId } });
      if (!player) throw new BadRequestException("Your account is not linked to a roster profile.");
      if (
        effectivePlayerStatus({
          status: player.status,
          statusBeforeLeave: player.statusBeforeLeave,
          injuryArea: player.injuryArea,
          expectedReturnDate: player.expectedReturnDate ? isoFromDb(player.expectedReturnDate) : null,
          leaveStart: player.leaveStart ? isoFromDb(player.leaveStart) : null,
          leaveEnd: player.leaveEnd ? isoFromDb(player.leaveEnd) : null,
        }) === "left"
      ) {
        throw new ForbiddenException("Left players cannot reply.");
      }
      const row = await this.prisma.attendance.upsert({
        where: { playerId_eventId: { playerId: player.id, eventId: event.id } },
        create: {
          clubId,
          playerId: player.id,
          eventId: event.id,
          status: body.status,
          recordedBy: "player",
          recordedByUserId: userId,
        },
        update: { status: body.status, recordedBy: "player", recordedByUserId: userId },
      });
      return {
        attendance: {
          id: row.id,
          playerId: player.id,
          status: row.status,
          recordedBy: row.recordedBy,
        },
      };
    }

    if (!managesClub(membership.role)) {
      throw new ForbiddenException("Only a manager can do that.");
    }
    const body = new ZodValidationPipe(managerAttendanceSchema).transform(raw);
    const player = await this.prisma.player.findFirst({ where: { id: body.playerId, clubId } });
    if (!player) throw new NotFoundException("Player not found.");
    const recordedBy = body.status === "unanswered" ? null : "manager";
    const row = await this.prisma.attendance.upsert({
      where: { playerId_eventId: { playerId: player.id, eventId: event.id } },
      create: {
        clubId,
        playerId: player.id,
        eventId: event.id,
        status: body.status,
        recordedBy,
        recordedByUserId: recordedBy ? userId : null,
      },
      update: {
        status: body.status,
        recordedBy,
        recordedByUserId: recordedBy ? userId : null,
      },
    });
    return {
      attendance: {
        id: row.id,
        playerId: player.id,
        playerName: player.name,
        shirtNumber: player.shirtNumber,
        status: row.status,
        recordedBy: row.recordedBy,
      },
    };
  }

  async getMyAttendance(clubId: string, userId: string, membership: ClubMembership) {
    if (membership.role !== "player") throw new ForbiddenException("Only a player can do that.");
    const player = await this.prisma.player.findFirst({ where: { clubId, userId } });
    if (!player) return { records: [] };
    const today = localISODate();
    const rows = await this.prisma.attendance.findMany({
      where: { playerId: player.id, clubId },
      include: { event: true },
      orderBy: { event: { date: "desc" } },
    });
    return {
      records: rows
        .filter((row) => isoFromDb(row.event.date) < today)
        .map((row) => ({
          eventId: row.eventId,
          type: row.event.type,
          date: isoFromDb(row.event.date),
          startTime: row.event.startTime,
          location: row.event.location,
          opponent: row.event.opponent,
          status: row.status,
          recordedBy: row.recordedBy,
          repliedAt: row.recordedBy ? row.updatedAt.toISOString() : null,
        })),
    };
  }

  async getMySummary(clubId: string, userId: string, membership: ClubMembership) {
    if (membership.role !== "player") throw new ForbiddenException("Only a player can do that.");
    const [club, player, totalEvents, lostScoresAgg] = await Promise.all([
      this.prisma.club.findUnique({
        where: { id: clubId },
        select: { attendanceAlertEnabled: true, attendanceAlertPercent: true },
      }),
      this.prisma.player.findFirst({ where: { clubId, userId } }),
      this.prisma.event.count({ where: { clubId } }),
      this.prisma.event.aggregate({
        where: { clubId, type: "match", scoreAgainst: { not: null } },
        _sum: { scoreAgainst: true },
      }),
    ]);

    if (!player) {
      return {
        playerLinked: false,
        attendanceRate: 0,
        totalEvents,
        attendanceAlertEnabled: club?.attendanceAlertEnabled ?? false,
        attendanceAlertPercent: club?.attendanceAlertPercent ?? null,
        goals: 0,
        assists: 0,
        saves: 0,
        savePercentage: 0,
        isGoalkeeper: false,
        comments: "",
        performanceGoals: "",
      };
    }

    const yesMaybeCount = await this.prisma.attendance.count({
      where: {
        clubId,
        playerId: player.id,
        status: { in: ["present", "maybe"] },
      },
    });
    const attendanceRate = attendancePercentage(yesMaybeCount, totalEvents);
    const lostScore = lostScoresAgg._sum.scoreAgainst ?? 0;
    const saveDenom = player.saves + lostScore;
    const savePercentage =
      saveDenom === 0 ? 0 : Math.round((player.saves / saveDenom) * 1000) / 10;

    return {
      playerLinked: true,
      attendanceRate,
      totalEvents,
      attendanceAlertEnabled: club?.attendanceAlertEnabled ?? false,
      attendanceAlertPercent: club?.attendanceAlertPercent ?? null,
      goals: player.goals,
      assists: player.assists,
      saves: player.saves,
      savePercentage,
      isGoalkeeper: canonicalPosition(player.position) === "Goalkeeper",
      comments: player.comments,
      performanceGoals: player.performanceGoals,
    };
  }
}
