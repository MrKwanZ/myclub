import {
  eventHasStarted,
  injuryStatusMessage,
  isPlayerOnLeave,
  leavePersistenceFields,
  leaveStatusMessage,
  type playerAccountSchema,
  type playerPatchSchema,
  playerStatusReportSchema,
  type PlayerWrite,
  rosterAttendanceMark,
} from "@myclub/shared";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { playerDto, playerJson } from "../../common/mappers/dto.mappers";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { ClubMembership } from "../../common/types/request";
import { isoFromDb, utcDate } from "../../dates";
import { hashPassword } from "../../password";
import { PrismaService } from "../../prisma/prisma.service";
import { dropFutureUnanswered, syncPlayerAttendance } from "../../rules";
import { dashboardPlayers, type DashboardPlayersQuery } from "./dashboard-players";

export type PlayerPatchBody = z.infer<typeof playerPatchSchema>;
export type PlayerAccountBody = z.infer<typeof playerAccountSchema>;

function shirtConflict(shirtNumber: number | null | undefined) {
  return new ConflictException(
    shirtNumber == null
      ? "Could not save the player."
      : `Shirt number ${shirtNumber} is already used by another player.`,
  );
}

async function assertShirtAvailable(
  prisma: PrismaService,
  clubId: string,
  shirtNumber: number | null | undefined,
  exceptPlayerId?: string,
) {
  if (shirtNumber == null) return;
  const taken = await prisma.player.findFirst({
    where: {
      clubId,
      shirtNumber,
      ...(exceptPlayerId ? { NOT: { id: exceptPlayerId } } : {}),
    },
    select: { id: true },
  });
  if (taken) throw shirtConflict(shirtNumber);
}

@Injectable()
export class PlayersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  dashboardPlayers(clubId: string, query: DashboardPlayersQuery) {
    return dashboardPlayers(this.prisma, clubId, query);
  }

  async listPlayers(clubId: string) {
    const [players, attendanceRows] = await Promise.all([
      this.prisma.player.findMany({
        where: { clubId },
        include: { user: { select: { email: true } } },
      }),
      this.prisma.attendance.findMany({
        where: { clubId },
        select: {
          playerId: true,
          status: true,
          event: { select: { date: true, startTime: true } },
        },
      }),
    ]);

    const now = new Date();
    const recentByPlayer = new Map<string, ("S" | "A")[]>();
    const grouped = new Map<string, { stamp: string; mark: "S" | "A" }[]>();
    for (const row of attendanceRows) {
      const date = isoFromDb(row.event.date);
      if (!eventHasStarted(date, row.event.startTime, now)) continue;
      const mark = rosterAttendanceMark(row.status, true);
      if (!mark) continue;
      const list = grouped.get(row.playerId) ?? [];
      list.push({ stamp: `${date}T${row.event.startTime}`, mark });
      grouped.set(row.playerId, list);
    }
    for (const [playerId, list] of grouped) {
      list.sort((a, b) => b.stamp.localeCompare(a.stamp));
      recentByPlayer.set(
        playerId,
        list.slice(0, 5).reverse().map((item) => item.mark),
      );
    }

    players.sort((a, b) => {
      if (a.shirtNumber == null && b.shirtNumber != null) return 1;
      if (a.shirtNumber != null && b.shirtNumber == null) return -1;
      if (a.shirtNumber != null && b.shirtNumber != null && a.shirtNumber !== b.shirtNumber) {
        return a.shirtNumber - b.shirtNumber;
      }
      return a.name.localeCompare(b.name);
    });

    return {
      players: players.map((player) => ({
        ...playerJson(player),
        recentAttendance: recentByPlayer.get(player.id) ?? [],
      })),
    };
  }

  async getPlayer(clubId: string, playerId: string) {
    const player = await this.prisma.player.findFirst({
      where: { id: playerId, clubId },
      include: { user: { select: { email: true } } },
    });
    if (!player) throw new NotFoundException("Player not found.");

    const [totalEvents, yesMaybeCount, lostScoresAgg] = await Promise.all([
      this.prisma.event.count({ where: { clubId } }),
      this.prisma.attendance.count({
        where: {
          clubId,
          playerId: player.id,
          status: { in: ["present", "maybe"] },
        },
      }),
      this.prisma.event.aggregate({
        where: { clubId, type: "match", scoreAgainst: { not: null } },
        _sum: { scoreAgainst: true },
      }),
    ]);

    const attendanceRate =
      totalEvents === 0 ? 0 : Math.round((yesMaybeCount / totalEvents) * 1000) / 10;
    const lostScore = lostScoresAgg._sum.scoreAgainst ?? 0;
    const saveDenom = player.saves + lostScore;
    const savePercentage =
      saveDenom === 0 ? 0 : Math.round((player.saves / saveDenom) * 1000) / 10;

    return {
      player: {
        ...playerJson(player),
        attendanceRate,
        savePercentage,
      },
    };
  }

  async createPlayer(clubId: string, body: PlayerWrite) {
    const injured = body.status === "injured";
    const onLeave = body.status === "left";
    const leaveStartIso = onLeave && body.leaveStart ? body.leaveStart : null;
    const leaveEndIso = onLeave && body.leaveEnd ? body.leaveEnd : null;
    const leavePatch =
      onLeave && leaveStartIso && leaveEndIso
        ? leavePersistenceFields(
            {
              status: "active",
              injuryArea: injured ? body.injuryArea : "",
              expectedReturnDate: injured && body.expectedReturnDate ? body.expectedReturnDate : null,
              leaveStart: leaveStartIso,
              leaveEnd: leaveEndIso,
            },
            leaveStartIso,
            leaveEndIso,
          )
        : null;
    await assertShirtAvailable(this.prisma, clubId, body.shirtNumber);
    let player;
    try {
      player = await this.prisma.player.create({
      data: {
        clubId,
        name: body.name,
        position: body.position,
        shirtNumber: body.shirtNumber ?? null,
        contact: body.contact,
        status: body.status,
        goals: body.goals,
        assists: body.assists,
        yellowCards: body.yellowCards,
        redCards: body.redCards,
        playedMinutes: body.playedMinutes,
        saves: body.saves,
        comments: body.comments,
        performanceGoals: body.performanceGoals,
        injuryArea: onLeave ? (leavePatch?.injuryArea ?? "") : injured ? body.injuryArea : "",
        expectedReturnDate: onLeave
          ? leavePatch?.expectedReturnDate
            ? utcDate(leavePatch.expectedReturnDate)
            : null
          : injured && body.expectedReturnDate
            ? utcDate(body.expectedReturnDate)
            : null,
        leaveStart: leaveStartIso ? utcDate(leaveStartIso) : null,
        leaveEnd: leaveEndIso ? utcDate(leaveEndIso) : null,
        statusBeforeLeave: onLeave ? (leavePatch?.statusBeforeLeave ?? "active") : null,
      },
    });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw shirtConflict(body.shirtNumber);
      }
      throw error;
    }
    const onLeaveNow = isPlayerOnLeave({
      status: player.status,
      statusBeforeLeave: player.statusBeforeLeave,
      injuryArea: player.injuryArea,
      expectedReturnDate: player.expectedReturnDate ? isoFromDb(player.expectedReturnDate) : null,
      leaveStart: player.leaveStart ? isoFromDb(player.leaveStart) : null,
      leaveEnd: player.leaveEnd ? isoFromDb(player.leaveEnd) : null,
    });
    if (!onLeaveNow) await syncPlayerAttendance(player.id, clubId, this.prisma);
    else await dropFutureUnanswered(player.id, this.prisma);
    return { player: await playerDto(this.prisma, player.id) };
  }

  async updatePlayer(clubId: string, playerId: string, body: PlayerPatchBody) {
    const existing = await this.prisma.player.findFirst({
      where: { id: playerId, clubId },
    });
    if (!existing) throw new NotFoundException("Player not found.");

    const status = body.status ?? existing.status;
    const injured = status === "injured";
    const onLeave = status === "left";
    const leaveStart = !onLeave
      ? null
      : body.leaveStart === undefined
        ? existing.leaveStart
        : body.leaveStart
          ? utcDate(body.leaveStart)
          : null;
    const leaveEnd = !onLeave
      ? null
      : body.leaveEnd === undefined
        ? existing.leaveEnd
        : body.leaveEnd
          ? utcDate(body.leaveEnd)
          : null;
    const leaveStartIso = leaveStart ? isoFromDb(leaveStart) : null;
    const leaveEndIso = leaveEnd ? isoFromDb(leaveEnd) : null;

    let injuryArea = "";
    let expectedReturnDate: Date | null = null;
    let statusBeforeLeave: string | null = null;

    if (onLeave && leaveStartIso && leaveEndIso) {
      const leavePatch = leavePersistenceFields(
        {
          status: existing.status,
          statusBeforeLeave: existing.statusBeforeLeave,
          injuryArea: existing.injuryArea,
          expectedReturnDate: existing.expectedReturnDate ? isoFromDb(existing.expectedReturnDate) : null,
          leaveStart: leaveStartIso,
          leaveEnd: leaveEndIso,
        },
        leaveStartIso,
        leaveEndIso,
      );
      injuryArea = leavePatch.injuryArea;
      expectedReturnDate = leavePatch.expectedReturnDate ? utcDate(leavePatch.expectedReturnDate) : null;
      statusBeforeLeave = leavePatch.statusBeforeLeave;
    } else if (injured) {
      injuryArea = (body.injuryArea ?? existing.injuryArea).trim();
      if (!injuryArea) throw new BadRequestException("Injury Area is required.");
      expectedReturnDate =
        body.expectedReturnDate === undefined
          ? existing.expectedReturnDate
          : body.expectedReturnDate
            ? utcDate(body.expectedReturnDate)
            : null;
    }

    if (body.shirtNumber !== undefined) {
      await assertShirtAvailable(this.prisma, clubId, body.shirtNumber, existing.id);
    }
    let player;
    try {
      player = await this.prisma.player.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.position !== undefined ? { position: body.position } : {}),
        ...(body.shirtNumber !== undefined ? { shirtNumber: body.shirtNumber } : {}),
        ...(body.contact !== undefined ? { contact: body.contact } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.goals !== undefined ? { goals: body.goals } : {}),
        ...(body.assists !== undefined ? { assists: body.assists } : {}),
        ...(body.yellowCards !== undefined ? { yellowCards: body.yellowCards } : {}),
        ...(body.redCards !== undefined ? { redCards: body.redCards } : {}),
        ...(body.playedMinutes !== undefined ? { playedMinutes: body.playedMinutes } : {}),
        ...(body.saves !== undefined ? { saves: body.saves } : {}),
        ...(body.comments !== undefined ? { comments: body.comments } : {}),
        ...(body.performanceGoals !== undefined ? { performanceGoals: body.performanceGoals } : {}),
        injuryArea,
        expectedReturnDate,
        leaveStart,
        leaveEnd,
        statusBeforeLeave,
      },
    });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw shirtConflict(body.shirtNumber);
      }
      throw error;
    }
    const onLeaveNow = isPlayerOnLeave({
      status: player.status,
      statusBeforeLeave: player.statusBeforeLeave,
      injuryArea: player.injuryArea,
      expectedReturnDate: player.expectedReturnDate ? isoFromDb(player.expectedReturnDate) : null,
      leaveStart: player.leaveStart ? isoFromDb(player.leaveStart) : null,
      leaveEnd: player.leaveEnd ? isoFromDb(player.leaveEnd) : null,
    });
    if (onLeaveNow) await dropFutureUnanswered(player.id, this.prisma);
    else await syncPlayerAttendance(player.id, clubId, this.prisma);
    return { player: await playerDto(this.prisma, player.id) };
  }

  async deletePlayer(clubId: string, playerId: string) {
    const existing = await this.prisma.player.findFirst({
      where: { id: playerId, clubId },
    });
    if (!existing) throw new NotFoundException("Player not found.");
    await this.prisma.player.delete({ where: { id: existing.id } });
    return { ok: true };
  }

  async linkAccount(clubId: string, playerId: string, body: PlayerAccountBody) {
    const player = await this.prisma.player.findFirst({
      where: { id: playerId, clubId },
    });
    if (!player) throw new NotFoundException("Player not found.");

    const password = body.password || undefined;
    const existing = await this.prisma.user.findUnique({ where: { email: body.email } });

    if (player.userId && (!existing || player.userId !== existing.id)) {
      throw new ConflictException("This player is already linked to another account.");
    }

    if (existing) {
      const member = await this.prisma.membership.findUnique({
        where: { userId_clubId: { userId: existing.id, clubId } },
      });
      if (member && member.role !== "player") {
        throw new ConflictException("That email already belongs to a manager of this club.");
      }
      const otherPlayer = await this.prisma.player.findFirst({
        where: { clubId, userId: existing.id, NOT: { id: player.id } },
      });
      if (otherPlayer) {
        throw new ConflictException("That account is already linked to another player.");
      }
      await this.prisma.$transaction(async (tx) => {
        await tx.player.update({ where: { id: player.id }, data: { userId: existing.id } });
        if (!member) {
          await tx.membership.create({ data: { userId: existing.id, clubId, role: "player" } });
        }
      });
      return { player: await playerDto(this.prisma, player.id), linkedExisting: true };
    }

    if (!password) throw new BadRequestException("Password is required for a new account.");
    await this.prisma.user.create({
      data: {
        email: body.email,
        name: player.name,
        passwordHash: await hashPassword(password),
        memberships: { create: { clubId, role: "player" } },
        players: { connect: { id: player.id } },
      },
    });
    return { player: await playerDto(this.prisma, player.id), linkedExisting: false };
  }

  async reportStatus(clubId: string, userId: string, membership: ClubMembership, rawBody: unknown) {
    if (membership.role !== "player") {
      throw new ForbiddenException("Only a player can report a status.");
    }
    const existing = await this.prisma.player.findFirst({ where: { clubId, userId } });
    if (!existing) throw new NotFoundException("Your roster profile is not linked.");
    const body = new ZodValidationPipe(playerStatusReportSchema).transform(rawBody);

    if (body.kind === "injury") {
      const injuryArea = (body.injuryArea ?? "").trim();
      const expectedReturnDate = body.expectedReturnDate;
      if (!injuryArea || !expectedReturnDate) {
        throw new BadRequestException("Injury Area is required.");
      }
      const player = await this.prisma.player.update({
        where: { id: existing.id },
        data: {
          status: "injured",
          injuryArea,
          expectedReturnDate: utcDate(expectedReturnDate),
          leaveStart: null,
          leaveEnd: null,
        },
      });
      await syncPlayerAttendance(player.id, clubId, this.prisma);
      const message = injuryStatusMessage(existing.name, injuryArea, expectedReturnDate);
      await this.prisma.statusNotice.create({
        data: { clubId, playerId: player.id, message, remarks: body.remarks },
      });
      return { player: await playerDto(this.prisma, player.id) };
    }

    const leaveStart = body.leaveStart;
    const leaveEnd = body.leaveEnd;
    if (!leaveStart || !leaveEnd) throw new BadRequestException("Leave Period is required.");
    const leavePatch = leavePersistenceFields(
      {
        status: existing.status,
        statusBeforeLeave: existing.statusBeforeLeave,
        injuryArea: existing.injuryArea,
        expectedReturnDate: existing.expectedReturnDate ? isoFromDb(existing.expectedReturnDate) : null,
        leaveStart,
        leaveEnd,
      },
      leaveStart,
      leaveEnd,
    );
    const player = await this.prisma.player.update({
      where: { id: existing.id },
      data: {
        status: "left",
        injuryArea: leavePatch.injuryArea,
        expectedReturnDate: leavePatch.expectedReturnDate ? utcDate(leavePatch.expectedReturnDate) : null,
        leaveStart: utcDate(leaveStart),
        leaveEnd: utcDate(leaveEnd),
        statusBeforeLeave: leavePatch.statusBeforeLeave,
      },
    });
    await dropFutureUnanswered(player.id, this.prisma);
    const message = leaveStatusMessage(existing.name, leaveStart, leaveEnd);
    await this.prisma.statusNotice.create({
      data: { clubId, playerId: player.id, message, remarks: body.leaveReason ?? "" },
    });
    return { player: await playerDto(this.prisma, player.id) };
  }
}
