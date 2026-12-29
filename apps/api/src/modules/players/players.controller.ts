import {
  playerAccountSchema,
  playerPatchSchema,
  type PlayerWrite,
  playerWriteSchema,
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
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { User } from "@prisma/client";
import type { Response } from "express";
import { CurrentMembership } from "../../common/decorators/current-membership.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { AuthGuard } from "../../common/guards/auth.guard";
import { ClubManagerGuard } from "../../common/guards/club-manager.guard";
import { ClubMemberGuard } from "../../common/guards/club-member.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import type { ClubMembership } from "../../common/types/request";
import { dashboardPlayersQuery, type DashboardPlayersQuery } from "./dashboard-players";
import {
  type PlayerAccountBody,
  type PlayerPatchBody,
  PlayersService,
} from "./players.service";

@Controller("clubs/:clubId")
@UseGuards(AuthGuard, ClubMemberGuard)
export class PlayersController {
  constructor(@Inject(PlayersService) private readonly playersService: PlayersService) {}

  @Get("dashboard/players")
  @UseGuards(ClubManagerGuard)
  dashboardPlayers(
    @Param("clubId") clubId: string,
    @Query(new ZodValidationPipe(dashboardPlayersQuery)) query: DashboardPlayersQuery,
  ) {
    return this.playersService.dashboardPlayers(clubId, query);
  }

  @Get("players")
  @UseGuards(ClubManagerGuard)
  listPlayers(@Param("clubId") clubId: string) {
    return this.playersService.listPlayers(clubId);
  }

  @Get("players/:playerId")
  @UseGuards(ClubManagerGuard)
  getPlayer(@Param("clubId") clubId: string, @Param("playerId") playerId: string) {
    return this.playersService.getPlayer(clubId, playerId);
  }

  @Post("players")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ClubManagerGuard)
  createPlayer(
    @Param("clubId") clubId: string,
    @Body(new ZodValidationPipe(playerWriteSchema)) body: PlayerWrite,
  ) {
    return this.playersService.createPlayer(clubId, body);
  }

  @Patch("players/:playerId")
  @UseGuards(ClubManagerGuard)
  updatePlayer(
    @Param("clubId") clubId: string,
    @Param("playerId") playerId: string,
    @Body(new ZodValidationPipe(playerPatchSchema)) body: PlayerPatchBody,
  ) {
    return this.playersService.updatePlayer(clubId, playerId, body);
  }

  @Delete("players/:playerId")
  @UseGuards(ClubManagerGuard)
  deletePlayer(@Param("clubId") clubId: string, @Param("playerId") playerId: string) {
    return this.playersService.deletePlayer(clubId, playerId);
  }

  @Post("players/:playerId/account")
  @UseGuards(ClubManagerGuard)
  async linkAccount(
    @Param("clubId") clubId: string,
    @Param("playerId") playerId: string,
    @Body(new ZodValidationPipe(playerAccountSchema)) body: PlayerAccountBody,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.playersService.linkAccount(clubId, playerId, body);
    res.status(result.linkedExisting ? HttpStatus.OK : HttpStatus.CREATED);
    return result;
  }

  @Post("me/status")
  @HttpCode(HttpStatus.OK)
  reportStatus(
    @Param("clubId") clubId: string,
    @CurrentUser() user: User,
    @CurrentMembership() membership: ClubMembership,
    @Body() rawBody: unknown,
  ) {
    return this.playersService.reportStatus(clubId, user.id, membership, rawBody);
  }
}
