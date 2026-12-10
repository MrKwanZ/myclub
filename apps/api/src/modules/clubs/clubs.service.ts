import {
  clubImportPlayerSchema,
  type announcementWriteSchema,
  type ClubImport,
  type ClubImportResult,
  type clubPatchSchema,
  type ClubWrite,
  type RosterImportMatch,
  type RosterImportRow,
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
import { clubDto, publicUser } from "../../common/mappers/dto.mappers";
import { imageUploadToDataUrl } from "../../common/uploads/image-upload";
import { utcDate } from "../../dates";
import { PrismaService } from "../../prisma/prisma.service";
import { dashboardFor, dropFutureUnanswered, normalizeEvent } from "../../rules";

export type ClubPatchBody = z.infer<typeof clubPatchSchema>;
export type AnnouncementWriteBody = z.infer<typeof announcementWriteSchema>;

function rosterKey({ name, shirtNumber }: RosterImportRow) {
  return shirtNumber == null ? null : `${shirtNumber}:${name.trim().toLowerCase()}`;
}

async function findRosterImportMatches(tx: Prisma.TransactionClient, clubId: string, rows: RosterImportRow[]) {
  const numbers = [...new Set(rows.flatMap(({ shirtNumber }) => shirtNumber == null ? [] : [shirtNumber]))];
  const candidates = numbers.length === 0 ? [] : await tx.player.findMany({
    where: { clubId, shirtNumber: { in: numbers } },
    select: { id: true, name: true, shirtNumber: true, status: true },
  });
  const byKey = new Map<string, (RosterImportMatch & { status: string })[]>();
  for (const { id, name, shirtNumber, status } of candidates) {
    if (shirtNumber == null) continue;
    const key = rosterKey({ name, shirtNumber })!;
    const matches = byKey.get(key) ?? [];
    matches.push({ id, name, shirtNumber, status });
    byKey.set(key, matches);
  }

  const seen = new Set<string>();
  const matched = new Map<RosterImportRow, RosterImportMatch & { status: string }>();
  for (const row of rows) {
    const key = rosterKey(row);
    if (key === null) continue;
    const label = `${row.name} (Shirt No.: ${row.shirtNumber})`;
    if (seen.has(key)) throw new BadRequestException(`Keep only one CSV row for ${label}.`);
    seen.add(key);
    const matches = byKey.get(key);
    if (!matches) continue;
    if (matches.length > 1) {
      throw new ConflictException(`More than one roster player matches ${label}. Resolve the duplicates in Roster before importing.`);
    }
    matched.set(row, matches[0]);
  }
  return matched;
}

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

  async importClubData(clubId: string, body: ClubImport): Promise<ClubImportResult> {
    const confirmedIds = body.confirmedPlayerIds && new Set(body.confirmedPlayerIds);
    return this.prisma.$transaction(async (tx): Promise<ClubImportResult> => {
      const players = body.players ?? [];
      const matched = confirmedIds ? await findRosterImportMatches(tx, clubId, players) : undefined;
      if (confirmedIds && matched) {
        const duplicates = [...matched.values()];
        if (confirmedIds.size === 0 && duplicates.length > 0) {
          return { duplicatePlayers: duplicates.map(({ id, name, shirtNumber }) => ({ id, name, shirtNumber })) };
        }
        if (confirmedIds.size !== duplicates.length || duplicates.some(({ id }) => !confirmedIds.has(id))) {
          throw new ConflictException("The roster changed. Confirm again to review the current matches.");
        }
        for (const [row, player] of matched) {
          const { name: _name, shirtNumber: _number, ...fields } = row;
          if (Object.keys(fields).length === 0) continue;
          await tx.player.update({
            where: { id: player.id, clubId },
            data: {
              ...fields,
              ...(fields.status && fields.status !== "injured" ? { injuryArea: "", expectedReturnDate: null } : {}),
              ...(fields.status && fields.status !== "left" ? { leaveStart: null, leaveEnd: null } : {}),
            },
          });
          if (fields.status === "left" && player.status !== "left") await dropFutureUnanswered(player.id, tx);
        }
      }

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

      const newPlayers = players.filter((row) => !matched?.has(row));
      if (newPlayers.length > 0) {
        await tx.player.createMany({
          data: newPlayers.map((row) => ({
            ...clubImportPlayerSchema.parse(row),
            clubId,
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
      return { imported: { players: players.length, transactions: transactions.length, events: events.length } };
    }, confirmedIds ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } : undefined).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new ConflictException("The roster changed. Confirm again to review the current matches.");
      }
      throw error;
    });
  }
}
