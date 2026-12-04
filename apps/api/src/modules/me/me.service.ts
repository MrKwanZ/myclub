import {
  type announcementReadSchema,
  attendanceAlertMessage,
  attendancePercentage,
  notificationWindowDays,
  type notificationWriteSchema,
  shouldWarnAttendance,
  type statusNoticeReadSchema,
} from "@myclub/shared";
import { Inject, Injectable } from "@nestjs/common";
import type { z } from "zod";
import { requireClubMembership } from "../../common/guards/club-access";
import { notificationDto } from "../../common/mappers/dto.mappers";
import { utcDate } from "../../dates";
import { PrismaService } from "../../prisma/prisma.service";

export type StatusNoticeReadBody = z.infer<typeof statusNoticeReadSchema>;
export type NotificationWriteBody = z.infer<typeof notificationWriteSchema>;
export type AnnouncementReadBody = z.infer<typeof announcementReadSchema>;

@Injectable()
export class MeService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async getAttendanceAlerts(userId: string) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId, role: "player" },
      select: { clubId: true },
    });
    const alerts: { clubId: string; message: string }[] = [];
    for (const membership of memberships) {
      const club = await this.prisma.club.findUnique({
        where: { id: membership.clubId },
        select: { attendanceAlertEnabled: true, attendanceAlertPercent: true },
      });
      if (!club?.attendanceAlertEnabled || club.attendanceAlertPercent == null) continue;
      const player = await this.prisma.player.findFirst({
        where: { clubId: membership.clubId, userId },
        select: { id: true },
      });
      if (!player) continue;
      const [totalEvents, attended] = await Promise.all([
        this.prisma.event.count({ where: { clubId: membership.clubId } }),
        this.prisma.attendance.count({
          where: {
            clubId: membership.clubId,
            playerId: player.id,
            status: { in: ["present", "maybe"] },
          },
        }),
      ]);
      const rate = attendancePercentage(attended, totalEvents);
      if (!shouldWarnAttendance(rate, club.attendanceAlertPercent, totalEvents)) continue;
      alerts.push({
        clubId: membership.clubId,
        message: attendanceAlertMessage(rate, club.attendanceAlertPercent),
      });
    }
    return { alerts };
  }

  async getStatusNotices(userId: string) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId, role: "manager" },
      select: { clubId: true },
    });
    const clubIds = memberships.map((membership) => membership.clubId);
    if (clubIds.length === 0) return { notices: [] };
    const notices = await this.prisma.statusNotice.findMany({
      where: { clubId: { in: clubIds }, reads: { none: { userId } } },
      orderBy: { createdAt: "asc" },
      select: { id: true, clubId: true, message: true, remarks: true },
    });
    return { notices };
  }

  async markStatusNoticesRead(userId: string, body: StatusNoticeReadBody) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId, role: "manager" },
      select: { clubId: true },
    });
    const clubIds = memberships.map((membership) => membership.clubId);
    if (clubIds.length === 0) return { ok: true };
    const notices = await this.prisma.statusNotice.findMany({
      where: { id: { in: body.ids }, clubId: { in: clubIds } },
      select: { id: true },
    });
    if (notices.length > 0) {
      await this.prisma.statusNoticeRead.createMany({
        data: notices.map((notice) => ({ noticeId: notice.id, userId })),
        skipDuplicates: true,
      });
    }
    return { ok: true };
  }

  async getNotifications(userId: string, clubId?: string) {
    const since = new Date(Date.now() - notificationWindowDays * 24 * 60 * 60 * 1000);
    const rows = await this.prisma.notification.findMany({
      where: {
        userId,
        createdAt: { gte: since },
        ...(clubId ? { OR: [{ clubId }, { clubId: null }] } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { notifications: rows.map(notificationDto) };
  }

  async createNotification(userId: string, body: NotificationWriteBody) {
    const clubId = body.clubId ?? null;
    if (clubId) await requireClubMembership(this.prisma, userId, clubId);
    const row = await this.prisma.notification.create({
      data: {
        userId,
        clubId,
        title: body.title,
        description: body.description,
        variant: body.variant,
        kind: body.kind,
        eventDate: body.eventDate ? utcDate(body.eventDate) : null,
      },
    });
    return { notification: notificationDto(row) };
  }

  async getAnnouncements(userId: string) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      select: { clubId: true },
    });
    const clubIds = memberships.map((membership) => membership.clubId);
    if (clubIds.length === 0) return { announcements: [] };
    const announcements = await this.prisma.announcement.findMany({
      where: { clubId: { in: clubIds }, reads: { none: { userId } } },
      orderBy: { createdAt: "asc" },
      take: 50,
      select: { id: true, clubId: true, title: true, content: true },
    });
    return { announcements };
  }

  async markAnnouncementsRead(userId: string, body: AnnouncementReadBody) {
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      select: { clubId: true },
    });
    const clubIds = memberships.map((membership) => membership.clubId);
    if (clubIds.length === 0) return { ok: true };
    const announcements = await this.prisma.announcement.findMany({
      where: { id: { in: body.ids }, clubId: { in: clubIds } },
      select: { id: true },
    });
    if (announcements.length > 0) {
      await this.prisma.announcementRead.createMany({
        data: announcements.map((announcement) => ({ announcementId: announcement.id, userId })),
        skipDuplicates: true,
      });
    }
    return { ok: true };
  }
}
