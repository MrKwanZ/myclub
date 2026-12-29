import {
  announcementWriteSchema,
  type ClubImport,
  clubImportSchema,
  clubPatchSchema,
  type ClubWrite,
  clubWriteSchema,
} from "@myclub/shared";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { User } from "@prisma/client";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { AuthGuard } from "../../common/guards/auth.guard";
import { ClubManagerGuard } from "../../common/guards/club-manager.guard";
import { ClubMemberGuard } from "../../common/guards/club-member.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { type AnnouncementWriteBody, type ClubPatchBody, ClubsService } from "./clubs.service";

@Controller("clubs")
@UseGuards(AuthGuard)
export class ClubsController {
  constructor(@Inject(ClubsService) private readonly clubsService: ClubsService) {}

  @Get()
  listClubs(@CurrentUser() user: User) {
    return this.clubsService.listClubs(user.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createClub(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(clubWriteSchema)) body: ClubWrite,
  ) {
    return this.clubsService.createClub(user.id, body);
  }

  @Post(":clubId/announcements")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ClubMemberGuard, ClubManagerGuard)
  createAnnouncement(
    @Param("clubId") clubId: string,
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(announcementWriteSchema)) body: AnnouncementWriteBody,
  ) {
    return this.clubsService.createAnnouncement(clubId, user.id, body);
  }

  @Post(":clubId/import")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ClubMemberGuard, ClubManagerGuard)
  importClubData(
    @Param("clubId") clubId: string,
    @Body(new ZodValidationPipe(clubImportSchema)) body: ClubImport,
  ) {
    return this.clubsService.importClubData(clubId, body);
  }

  @Get(":clubId")
  @UseGuards(ClubMemberGuard)
  getClub(@Param("clubId") clubId: string) {
    return this.clubsService.getClub(clubId);
  }

  @Patch(":clubId")
  @UseGuards(ClubMemberGuard, ClubManagerGuard)
  updateClub(
    @Param("clubId") clubId: string,
    @Body(new ZodValidationPipe(clubPatchSchema)) body: ClubPatchBody,
  ) {
    return this.clubsService.updateClub(clubId, body);
  }

  @Post(":clubId/logo")
  @HttpCode(HttpStatus.OK)
  @UseGuards(ClubMemberGuard, ClubManagerGuard)
  @UseInterceptors(FileInterceptor("file"))
  uploadLogo(
    @Param("clubId") clubId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query("commit") commit?: string,
  ) {
    return this.clubsService.uploadLogo(clubId, file, commit);
  }

  @Post(":clubId/jerseys")
  @HttpCode(HttpStatus.OK)
  @UseGuards(ClubMemberGuard, ClubManagerGuard)
  @UseInterceptors(FileInterceptor("file"))
  uploadJersey(
    @Param("clubId") clubId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query("commit") commit?: string,
  ) {
    return this.clubsService.uploadJersey(clubId, file, commit);
  }

  @Get(":clubId/dashboard")
  @UseGuards(ClubMemberGuard, ClubManagerGuard)
  getDashboard(@Param("clubId") clubId: string) {
    return this.clubsService.getDashboard(clubId);
  }

  @Get(":clubId/stats")
  @UseGuards(ClubMemberGuard, ClubManagerGuard)
  getStats(@Param("clubId") clubId: string) {
    return this.clubsService.getStats(clubId);
  }
}
