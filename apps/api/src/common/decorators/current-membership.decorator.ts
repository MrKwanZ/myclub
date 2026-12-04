import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { AuthenticatedRequest, ClubMembership } from "../types/request";

export const CurrentMembership = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ClubMembership => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.membership!;
  },
);
