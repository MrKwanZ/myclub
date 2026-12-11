import { localISODate } from "./dates";
import type { playerStatuses } from "./labels";

type PlayerStatus = (typeof playerStatuses)[number];

export interface PlayerLeaveStatusInput {
  status: string;
  statusBeforeLeave?: string | null;
  leaveStart: string | null;
  leaveEnd: string | null;
  injuryArea?: string;
  expectedReturnDate: string | null;
}

function storedStatusBeforeLeave(player: PlayerLeaveStatusInput): PlayerStatus {
  const stored = player.statusBeforeLeave;
  if (stored === "active" || stored === "injured" || stored === "left") return stored;
  if (player.injuryArea?.trim() && player.expectedReturnDate) return "injured";
  return "active";
}

export function isWithinLeavePeriod(leaveStart: string, leaveEnd: string, today: string) {
  return today >= leaveStart && today <= leaveEnd;
}

/** Roster status shown in lists and chips from stored status and leave dates. */
export function effectivePlayerStatus(
  player: PlayerLeaveStatusInput,
  today = localISODate(),
): PlayerStatus {
  if (player.status !== "left" || !player.leaveStart || !player.leaveEnd) {
    return player.status as PlayerStatus;
  }

  const { leaveStart, leaveEnd } = player;
  if (isWithinLeavePeriod(leaveStart, leaveEnd, today)) return "left";

  const previous = storedStatusBeforeLeave(player);
  if (
    today > leaveEnd &&
    previous === "injured" &&
    player.expectedReturnDate &&
    player.expectedReturnDate > leaveEnd
  ) {
    return "injured";
  }

  if (today < leaveStart || today > leaveEnd) {
    return previous === "injured" && player.expectedReturnDate && player.expectedReturnDate <= leaveEnd
      ? "active"
      : previous;
  }

  return "left";
}

export function isPlayerOnLeave(player: PlayerLeaveStatusInput, today = localISODate()) {
  return effectivePlayerStatus(player, today) === "left";
}

/** Writes injury and previous-status fields when scheduling or updating a leave period. */
export function leavePersistenceFields(
  existing: PlayerLeaveStatusInput,
  leaveStart: string,
  leaveEnd: string,
): {
  statusBeforeLeave: PlayerStatus;
  injuryArea: string;
  expectedReturnDate: string | null;
} {
  const before =
    existing.status !== "left"
      ? (existing.status as PlayerStatus)
      : storedStatusBeforeLeave({ ...existing, leaveStart, leaveEnd, status: "left" });
  const normalizedBefore: PlayerStatus = before === "left" ? "active" : before;
  const keepInjury =
    normalizedBefore === "injured" &&
    Boolean(existing.injuryArea?.trim()) &&
    Boolean(existing.expectedReturnDate && existing.expectedReturnDate > leaveEnd);
  return {
    statusBeforeLeave: normalizedBefore,
    injuryArea: keepInjury ? existing.injuryArea!.trim() : "",
    expectedReturnDate: keepInjury ? existing.expectedReturnDate : null,
  };
}