import {
  announcementReadSchema,
  notificationWriteSchema,
  statusNoticeReadSchema,
} from "@myclub/shared";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import type { User } from "@prisma/client";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { AuthGuard } from "../../common/guards/auth.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import {
  type AnnouncementReadBody,
  MeService,
  type NotificationWriteBody,
  type StatusNoticeReadBody,
} from "./me.service";

@Controller("me")
@UseGuards(AuthGuard)
export class MeController {
  constructor(@Inject(MeService) private readonly meService: MeService) {}

  @Get("attendance-alerts")
  getAttendanceAlerts(@CurrentUser() user: User) {
    return this.meService.getAttendanceAlerts(user.id);
  }

  @Get("status-notices")
  getStatusNotices(@CurrentUser() user: User) {
    return this.meService.getStatusNotices(user.id);
  }

  @Post("status-notices/read")
  @HttpCode(HttpStatus.OK)
  markStatusNoticesRead(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(statusNoticeReadSchema)) body: StatusNoticeReadBody,
  ) {
    return this.meService.markStatusNoticesRead(user.id, body);
  }

  @Get("notifications")
  getNotifications(@CurrentUser() user: User, @Query("clubId") clubId?: string) {
    return this.meService.getNotifications(user.id, clubId);
  }

  @Post("notifications")
  @HttpCode(HttpStatus.CREATED)
  createNotification(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(notificationWriteSchema)) body: NotificationWriteBody,
  ) {
    return this.meService.createNotification(user.id, body);
  }

  @Get("announcements")
  getAnnouncements(@CurrentUser() user: User) {
    return this.meService.getAnnouncements(user.id);
  }

  @Post("announcements/read")
  @HttpCode(HttpStatus.OK)
  markAnnouncementsRead(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(announcementReadSchema)) body: AnnouncementReadBody,
  ) {
    return this.meService.markAnnouncementsRead(user.id, body);
  }
}
