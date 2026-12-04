import type {
  LoginInput,
  passwordChangeSchema,
  profilePatchSchema,
  RegisterInput,
} from "@myclub/shared";
import { ConflictException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { Prisma, type User } from "@prisma/client";
import type { z } from "zod";
import { publicUser } from "../../common/mappers/dto.mappers";
import { imageUploadToDataUrl } from "../../common/uploads/image-upload";
import { hashPassword, verifyPassword } from "../../password";
import { PrismaService } from "../../prisma/prisma.service";
import { signToken } from "../../token";

export type ProfilePatchBody = z.infer<typeof profilePatchSchema>;
export type PasswordChangeBody = z.infer<typeof passwordChangeSchema>;

@Injectable()
export class AuthService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async register(body: RegisterInput) {
    try {
      const user = await this.prisma.user.create({
        data: {
          email: body.email,
          name: body.name,
          passwordHash: await hashPassword(body.password),
        },
      });
      return { user: await publicUser(this.prisma, user.id) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException("An account with that email already exists.");
      }
      throw error;
    }
  }

  async login(body: LoginInput) {
    const user = await this.prisma.user.findUnique({ where: { email: body.email } });
    if (!user) throw new UnauthorizedException("User does not exist");
    if (!(await verifyPassword(body.password, user.passwordHash))) {
      throw new UnauthorizedException("Incorrect password");
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return { token: signToken(user.id), user: await publicUser(this.prisma, user.id) };
  }

  async me(userId: string) {
    return { user: await publicUser(this.prisma, userId) };
  }

  async updateProfile(userId: string, body: ProfilePatchBody) {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: body.name,
        contact: body.contact,
        ...(body.avatarUrl ? { avatarUrl: body.avatarUrl } : {}),
      },
    });
    return { user: await publicUser(this.prisma, userId) };
  }

  async changePassword(user: User, body: PasswordChangeBody) {
    if (!(await verifyPassword(body.currentPassword, user.passwordHash))) {
      throw new UnauthorizedException("Incorrect password");
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(body.newPassword) },
    });
    return { ok: true };
  }

  async uploadAvatar(userId: string, file: Express.Multer.File | undefined, commit?: string) {
    const avatarUrl = imageUploadToDataUrl(file);
    if (commit === "0") return { avatarUrl };
    await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl } });
    return { user: await publicUser(this.prisma, userId), avatarUrl };
  }
}
