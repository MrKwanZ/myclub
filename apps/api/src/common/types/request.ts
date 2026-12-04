import type { User } from "@prisma/client";
import type { Request } from "express";

export type ClubMembership = {
  id: string;
  userId: string;
  clubId: string;
  role: string;
};

export interface AuthenticatedRequest extends Request {
  user?: User;
  membership?: ClubMembership;
}
