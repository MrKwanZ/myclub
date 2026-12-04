import { adminClubPatchSchema, adminUserPatchSchema } from "@myclub/shared";
import { Body, Controller, Delete, Get, Inject, Param, Patch, UseGuards } from "@nestjs/common";
import type { User } from "@prisma/client";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { AdminGuard } from "../../common/guards/admin.guard";
import { AuthGuard } from "../../common/guards/auth.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { type AdminClubPatchBody, AdminService, type AdminUserPatchBody } from "./admin.service";

@Controller("admin")
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(@Inject(AdminService) private readonly adminService: AdminService) {}

  @Get("users")
  listUsers() {
    return this.adminService.listUsers();
  }

  @Patch("users/:userId")
  updateUser(
    @Param("userId") userId: string,
    @Body(new ZodValidationPipe(adminUserPatchSchema)) body: AdminUserPatchBody,
  ) {
    return this.adminService.updateUser(userId, body);
  }

  @Delete("users/:userId")
  deleteUser(@CurrentUser() actor: User, @Param("userId") userId: string) {
    return this.adminService.deleteUser(actor.id, userId);
  }

  @Get("clubs")
  listClubs() {
    return this.adminService.listClubs();
  }

  @Patch("clubs/:clubId")
  updateClub(
    @Param("clubId") clubId: string,
    @Body(new ZodValidationPipe(adminClubPatchSchema)) body: AdminClubPatchBody,
  ) {
    return this.adminService.updateClub(clubId, body);
  }

  @Delete("clubs/:clubId")
  deleteClub(@Param("clubId") clubId: string) {
    return this.adminService.deleteClub(clubId);
  }
}
