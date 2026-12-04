import {
  type LoginInput,
  loginSchema,
  passwordChangeSchema,
  profilePatchSchema,
  type RegisterInput,
  registerSchema,
} from "@myclub/shared";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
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
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { AuthService, type PasswordChangeBody, type ProfilePatchBody } from "./auth.service";

@Controller("auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post("register")
  @HttpCode(HttpStatus.CREATED)
  register(@Body(new ZodValidationPipe(registerSchema)) body: RegisterInput) {
    return this.authService.register(body);
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  login(@Body(new ZodValidationPipe(loginSchema)) body: LoginInput) {
    return this.authService.login(body);
  }

  @Get("me")
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: User) {
    return this.authService.me(user.id);
  }

  @Patch("me")
  @UseGuards(AuthGuard)
  updateProfile(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(profilePatchSchema)) body: ProfilePatchBody,
  ) {
    return this.authService.updateProfile(user.id, body);
  }

  @Post("password")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  changePassword(
    @CurrentUser() user: User,
    @Body(new ZodValidationPipe(passwordChangeSchema)) body: PasswordChangeBody,
  ) {
    return this.authService.changePassword(user, body);
  }

  @Post("avatar")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  @UseInterceptors(FileInterceptor("file"))
  uploadAvatar(
    @CurrentUser() user: User,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query("commit") commit?: string,
  ) {
    return this.authService.uploadAvatar(user.id, file, commit);
  }
}
