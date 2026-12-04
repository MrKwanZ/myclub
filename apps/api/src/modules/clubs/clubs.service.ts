import type {
  announcementWriteSchema,
  ClubImport,
  clubPatchSchema,
  ClubWrite,
} from "@myclub/shared";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { z } from "zod";
import { clubDto, publicUser } from "../../common/mappers/dto.mappers";
import { imageUploadToDataUrl } from "../../common/uploads/image-upload";
import { utcDate } from "../../dates";
import { PrismaService } from "../../prisma/prisma.service";
import { dashboardFor, normalizeEvent } from "../../rules";

export type ClubPatchBody = z.infer<typeof clubPatchSchema>;
export type AnnouncementWriteBody = z.infer<typeof announcementWriteSchema>;

@Injectable()
export class ClubsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listClubs(userId: string) {
    const profile = await publicUser(this.prisma, userId);
    return { clubs: profile.memberships };
  }

  async createClub(userId: string, body: ClubWrite) {
    const club = await this.prisma.club.create({
      data: {
        name: body.name,
        description: body.description,
        goals: body.goals,
        memberships: { create: { userId, role: "manager" } },
      },
    });
    return {
      club: clubDto(club),
      user: await publicUser(this.prisma, userId),
    };
  }

  async getClub(clubId: string) {
    const club = await this.prisma.club.findUnique({ where: { id: clubId } });
    if (!club) throw new ForbiddenException("You are not a member of this club.");
    return { club: clubDto(club) };
  }

  async updateClub(clubId: string, body: ClubPatchBody) {
    const club = await this.prisma.club.update({ where: { id: clubId }, data: body });
    return { club: clubDto(club) };
  }

  async uploadLogo(clubId: string, file: Express.Multer.File | undefined, commit?: string) {
    const logoUrl = imageUploadToDataUrl(file);
    if (commit === "0") return { logoUrl };
    const club = await this.prisma.club.update({ where: { id: clubId }, data: { logoUrl } });
    return { club: clubDto(club) };
  }

  async uploadJersey(clubId: string, file: Express.Multer.File | undefined, commit?: string) {
    const jerseyUrl = imageUploadToDataUrl(file);
    if (commit === "0") return { jerseyUrl };
    const existing = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { jerseys: true },
    });
    if (!existing) throw new NotFoundException("Club not found.");
    if (existing.jerseys.length >= 12) throw new BadRequestException("Too many jerseys.");
    const club = await this.prisma.club.update({
      where: { id: clubId },
      data: { jerseys: [...existing.jerseys, jerseyUrl] },
    });
    return { club: clubDto(club), jerseyUrl };
  }

  async getDashboard(clubId: string) {
    return dashboardFor(clubId, this.prisma);
  }

  async createAnnouncement(clubId: string, authorId: string, body: AnnouncementWriteBody) {
    const announcement = await this.prisma.announcement.create({
      data: {
        clubId,
        authorId,
        title: body.title,
        content: body.content,
        reads: { create: { userId: authorId } },
      },
    });
    return {
      announcement: {
        id: announcement.id,
        clubId: announcement.clubId,
        title: announcement.title,
        content: announcement.content,
      },
    };
  }

  async importClubData(clubId: string, body: ClubImport) {
    const imported = await this.prisma.$transaction(async (tx) => {
      const players = body.players ?? [];
      const transactions = body.transactions ?? [];
      const events = (body.events ?? []).map((event) => {
        const normalized = normalizeEvent({
          type: event.type,
          opponent: event.opponent ?? null,
          scoreFor: event.scoreFor ?? null,
          scoreAgainst: event.scoreAgainst ?? null,
          result: null,
        });
        return {
          clubId,
          type: normalized.type,
          name: event.name,
          date: utcDate(event.date),
          startTime: event.startTime,
          location: event.location,
          notes: event.notes,
          opponent: normalized.opponent,
          scoreFor: normalized.scoreFor,
          scoreAgainst: normalized.scoreAgainst,
          result: normalized.result,
        };
      });

      if (players.length > 0) {
        await tx.player.createMany({
          data: players.map((player) => ({
            clubId,
            name: player.name,
            position: player.position,
            shirtNumber: player.shirtNumber ?? null,
            contact: player.contact,
            status: player.status,
            goals: player.goals,
            assists: player.assists,
            yellowCards: player.yellowCards,
            redCards: player.redCards,
            playedMinutes: player.playedMinutes,
            saves: player.saves,
          })),
        });
      }
      if (events.length > 0) await tx.event.createMany({ data: events });
      if (transactions.length > 0) {
        await tx.transaction.createMany({
          data: transactions.map((row) => ({
            clubId,
            type: row.type,
            amount: row.amount.toFixed(2),
            date: utcDate(row.date),
            item: row.item,
            notes: row.notes,
          })),
        });
      }

      const [activePlayers, clubEvents] = await Promise.all([
        tx.player.findMany({
          where: { clubId, status: { in: ["active", "injured"] } },
          select: { id: true },
        }),
        tx.event.findMany({ where: { clubId }, select: { id: true } }),
      ]);
      const attendance = activePlayers.flatMap((player) =>
        clubEvents.map((event) => ({
          clubId,
          playerId: player.id,
          eventId: event.id,
          status: "unanswered",
        })),
      );
      for (let index = 0; index < attendance.length; index += 1000) {
        await tx.attendance.createMany({
          data: attendance.slice(index, index + 1000),
          skipDuplicates: true,
        });
      }
      return { players: players.length, transactions: transactions.length, events: events.length };
    });
    return { imported };
  }
}
