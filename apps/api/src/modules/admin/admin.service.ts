import {
  type adminClubPatchSchema,
  type adminUserPatchSchema,
  compareClubName,
} from "@myclub/shared";
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { adminUserRows } from "../../common/mappers/dto.mappers";
import { PrismaService } from "../../prisma/prisma.service";

export type AdminUserPatchBody = z.infer<typeof adminUserPatchSchema>;
export type AdminClubPatchBody = z.infer<typeof adminClubPatchSchema>;

@Injectable()
export class AdminService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private async loadAdminUsers() {
    const users = await this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        lastLoginAt: true,
        memberships: {
          select: { id: true, role: true, clubId: true, club: { select: { name: true } } },
        },
      },
    });
    return adminUserRows(users);
  }

  private async loadAdminClubs() {
    const clubs = await this.prisma.club.findMany({
      select: { id: true, name: true, createdAt: true },
    });
    return clubs
      .map((club) => ({ id: club.id, name: club.name, createdAt: club.createdAt.toISOString() }))
      .sort((a, b) => compareClubName(a.name, b.name));
  }

  async listUsers() {
    return { users: await this.loadAdminUsers() };
  }

  async updateUser(userId: string, body: AdminUserPatchBody) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("User not found.");
    const club = await this.prisma.club.findUnique({
      where: { id: body.clubId },
      select: { id: true },
    });
    if (!club) throw new NotFoundException("Club not found.");

    if (body.membershipId) {
      const membership = await this.prisma.membership.findFirst({
        where: { id: body.membershipId, userId },
      });
      if (!membership) throw new NotFoundException("Membership not found.");
      if (membership.role === "admin" && body.role !== "admin") {
        const adminTotal = await this.prisma.membership.count({ where: { role: "admin" } });
        if (adminTotal <= 1) {
          throw new ForbiddenException("The administrator role can't be removed.");
        }
      }
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({ where: { id: userId }, data: { name: body.name, email: body.email } });
        if (body.membershipId) {
          await tx.membership.update({
            where: { id: body.membershipId },
            data: { role: body.role, clubId: body.clubId },
          });
        } else {
          await tx.membership.create({
            data: { userId, clubId: body.clubId, role: body.role },
          });
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException("That email or club membership is already in use.");
      }
      throw error;
    }
    return { users: await this.loadAdminUsers() };
  }

  async deleteUser(actorId: string, userId: string) {
    if (userId === actorId) {
      throw new ForbiddenException("You can't delete your own account.");
    }
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("User not found.");
    const theirAdmin = await this.prisma.membership.count({ where: { userId, role: "admin" } });
    const adminTotal = await this.prisma.membership.count({ where: { role: "admin" } });
    if (theirAdmin > 0 && theirAdmin >= adminTotal) {
      throw new ForbiddenException("The administrator account can't be deleted.");
    }
    await this.prisma.user.delete({ where: { id: userId } });
    return { ok: true };
  }

  async listClubs() {
    return { clubs: await this.loadAdminClubs() };
  }

  async updateClub(clubId: string, body: AdminClubPatchBody) {
    const existing = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("Club not found.");
    await this.prisma.club.update({ where: { id: clubId }, data: { name: body.name } });
    return { clubs: await this.loadAdminClubs() };
  }

  async deleteClub(clubId: string) {
    const existing = await this.prisma.club.findUnique({
      where: { id: clubId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException("Club not found.");
    const adminOnClub = await this.prisma.membership.count({ where: { clubId, role: "admin" } });
    const adminTotal = await this.prisma.membership.count({ where: { role: "admin" } });
    if (adminOnClub > 0 && adminOnClub >= adminTotal) {
      throw new ForbiddenException("The administrator club can't be deleted.");
    }
    await this.prisma.club.delete({ where: { id: clubId } });
    return { ok: true };
  }
}
