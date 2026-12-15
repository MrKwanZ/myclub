import {
  layoutLineupPlayers,
  normalizeLineupPosition,
  validateLineupAddition,
  type Player,
  type PositionedLineupPlayer,
} from "@myclub/shared";

export type LineupCandidate = Pick<Player, "id" | "name" | "shirtNumber" | "position">;

export function initialLineupBoard() {
  return {
    lineupPlayers: [] as PositionedLineupPlayer[],
    selectedJersey: null as string | null,
    selectedPitchPlayerId: null as string | null,
  };
}

/** The first visit keeps the board. A later visit clears jersey, players, and positions. */
export function lineupResetsOnFocus(hasFocusedBefore: boolean) {
  return hasFocusedBefore;
}

/** Player list height follows the screen, with a floor and a ceiling so the sheet stays usable. */
export function lineupPlayerListMaxHeight(windowHeight: number) {
  return Math.max(160, Math.min(420, Math.round(windowHeight * 0.42)));
}

/**
 * Applies a multiple-selection change to the board.
 * Players already placed keep their dragged positions. A rejected addition is left off the board.
 */
export function selectLineupPlayers(
  roster: readonly LineupCandidate[],
  current: readonly PositionedLineupPlayer[],
  nextIds: readonly string[],
): { players: PositionedLineupPlayer[]; error: string | null } {
  const playerById = new Map(roster.map((player) => [player.id, player]));
  const requested = new Set(nextIds);
  const currentIds = new Set(current.map((item) => item.playerId));
  const remaining = current.filter((item) => requested.has(item.playerId));
  const addedIds = nextIds.filter((id) => !currentIds.has(id));

  if (addedIds.length === 0) {
    return { players: layoutLineupPlayers([...remaining]), error: null };
  }

  const working = [...remaining];
  let rejection: string | null = null;
  for (const id of addedIds) {
    const candidate = playerById.get(id);
    if (!candidate) continue;
    const err = validateLineupAddition(working, candidate);
    if (err) {
      rejection = err;
      break;
    }
    working.push({
      playerId: candidate.id,
      name: candidate.name,
      shirtNumber: candidate.shirtNumber,
      position: normalizeLineupPosition(candidate.position),
      x: 50,
      y: 50,
      dragged: false,
    });
  }

  return { players: layoutLineupPlayers(working), error: rejection };
}
