import {
  eventPatchSchema,
  type EventWrite,
  eventWriteSchema,
  lineupWriteSchema,
} from "@myclub/shared";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import type { User } from "@prisma/client";
import { CurrentMembership } from "../../common/decorators/current-membership.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { AuthGuard } from "../../common/guards/auth.guard";
import { ClubManagerGuard } from "../../common/guards/club-manager.guard";
import { ClubMemberGuard } from "../../common/guards/club-member.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { ClubMembership } from "../../common/types/request";
import { type EventPatchBody, EventsService, type LineupWriteBody } from "./events.service";

@Controller("clubs/:clubId")
@UseGuards(AuthGuard, ClubMemberGuard)
export class EventsController {
  constructor(@Inject(EventsService) private readonly eventsService: EventsService) {}

  @Get("events")
  listEvents(
    @Param("clubId") clubId: string,
    @CurrentUser() user: User,
    @CurrentMembership() membership: ClubMembership,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("upcoming") upcoming?: string,
    @Query("finished") finished?: string,
    @Query("type") type?: string,
  ) {
    return this.eventsService.listEvents(clubId, user.id, membership, {
      from,
      to,
      upcoming,
      finished,
      type,
    });
  }

  @Post("events")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ClubManagerGuard)
  createEvent(
    @Param("clubId") clubId: string,
    @Body(new ZodValidationPipe(eventWriteSchema)) body: EventWrite,
  ) {
    return this.eventsService.createEvent(clubId, body);
  }

  @Patch("events/:eventId")
  @UseGuards(ClubManagerGuard)
  updateEvent(
    @Param("clubId") clubId: string,
    @Param("eventId") eventId: string,
    @Body(new ZodValidationPipe(eventPatchSchema)) body: EventPatchBody,
  ) {
    return this.eventsService.updateEvent(clubId, eventId, body);
  }

  @Delete("events/:eventId")
  @UseGuards(ClubManagerGuard)
  deleteEvent(@Param("clubId") clubId: string, @Param("eventId") eventId: string) {
    return this.eventsService.deleteEvent(clubId, eventId);
  }

  @Put("events/:eventId/lineup")
  @UseGuards(ClubManagerGuard)
  updateLineup(
    @Param("clubId") clubId: string,
    @Param("eventId") eventId: string,
    @Body(new ZodValidationPipe(lineupWriteSchema)) body: LineupWriteBody,
  ) {
    return this.eventsService.updateLineup(clubId, eventId, body);
  }

  @Get("events/:eventId/attendance")
  getEventAttendance(
    @Param("clubId") clubId: string,
    @Param("eventId") eventId: string,
    @CurrentUser() user: User,
    @CurrentMembership() membership: ClubMembership,
  ) {
    return this.eventsService.getEventAttendance(clubId, eventId, user.id, membership);
  }

  @Put("events/:eventId/attendance")
  updateEventAttendance(
    @Param("clubId") clubId: string,
    @Param("eventId") eventId: string,
    @CurrentUser() user: User,
    @CurrentMembership() membership: ClubMembership,
    @Body() raw: unknown,
  ) {
    return this.eventsService.updateEventAttendance(clubId, eventId, user.id, membership, raw);
  }

  @Get("me/attendance")
  getMyAttendance(
    @Param("clubId") clubId: string,
    @CurrentUser() user: User,
    @CurrentMembership() membership: ClubMembership,
  ) {
    return this.eventsService.getMyAttendance(clubId, user.id, membership);
  }

  @Get("me/summary")
  getMySummary(
    @Param("clubId") clubId: string,
    @CurrentUser() user: User,
    @CurrentMembership() membership: ClubMembership,
  ) {
    return this.eventsService.getMySummary(clubId, user.id, membership);
  }
}
