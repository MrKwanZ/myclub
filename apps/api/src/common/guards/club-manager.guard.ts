import { managesClub } from "@myclub/shared";
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { AuthenticatedRequest } from "../types/request";

@Injectable()
export class ClubManagerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.membership || !managesClub(req.membership.role)) {
      throw new ForbiddenException("Only a manager can do that.");
    }
    return true;
  }
}
