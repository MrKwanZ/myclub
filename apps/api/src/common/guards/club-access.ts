import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../../prisma/prisma.service";
import type { ClubMembership } from "../types/request";

export async function requireClubMembership(
  prisma: PrismaService,
  userId: string,
  clubId: string,
): Promise<ClubMembership> {
  const admin = await prisma.membership.findFirst({ where: { userId, role: "admin" } });
  if (admin) {
    const club = await prisma.club.findUnique({ where: { id: clubId }, select: { id: true } });
    if (!club) throw new NotFoundException("Club not found.");
    return { ...admin, clubId, role: "admin" };
  }
  const membership = await prisma.membership.findUnique({
    where: { userId_clubId: { userId, clubId } },
  });
  if (!membership) throw new ForbiddenException("You are not a member of this club.");
  if (membership.role !== "manager" && membership.role !== "player") {
    throw new ForbiddenException("You can't do that in this club.");
  }
  return membership;
}
