import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import type { AuthenticatedRequest } from "../types/request";
import { requireClubMembership } from "./club-access";

@Injectable()
export class ClubMemberGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.user) throw new UnauthorizedException("Sign in required.");
    const rawClubId = req.params?.clubId;
    const clubId = Array.isArray(rawClubId) ? rawClubId[0] : rawClubId;
    if (!clubId) throw new ForbiddenException("You are not a member of this club.");
    req.membership = await requireClubMembership(this.prisma, req.user.id, clubId);
    return true;
  }
}
