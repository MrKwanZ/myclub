import {
  initialLineupBoard,
  lineupPlayerListMaxHeight,
  lineupResetsOnFocus,
  selectLineupPlayers,
  type LineupCandidate,
} from "../screens/lineupBoard";

const keeper: LineupCandidate = { id: "p1", name: "Keeper One", shirtNumber: 1, position: "Goalkeeper" };
const secondKeeper: LineupCandidate = { id: "p2", name: "Keeper Two", shirtNumber: 13, position: "Goalkeeper" };
const striker: LineupCandidate = { id: "p3", name: "Striker Nine", shirtNumber: 9, position: "Forward" };
const roster = [keeper, secondKeeper, striker];

describe("lineup board", () => {
  it("starts with an empty board and no jersey", () => {
    expect(initialLineupBoard()).toEqual({
      lineupPlayers: [],
      selectedJersey: null,
      selectedPitchPlayerId: null,
    });
  });

  it("keeps the board on the first visit and clears it on the next visit", () => {
    expect(lineupResetsOnFocus(false)).toBe(false);
    expect(lineupResetsOnFocus(true)).toBe(true);
  });

  it("sizes the player list from the screen height", () => {
    expect(lineupPlayerListMaxHeight(200)).toBe(160);
    expect(lineupPlayerListMaxHeight(800)).toBe(336);
    expect(lineupPlayerListMaxHeight(2000)).toBe(420);
  });

  it("adds a valid player, rejects a second goalkeeper, and clears the list when that player is removed", () => {
    const first = selectLineupPlayers(roster, [], [keeper.id]);
    expect(first.error).toBeNull();
    expect(first.players.map((player) => player.playerId)).toEqual(["p1"]);

    const rejected = selectLineupPlayers(roster, first.players, [keeper.id, secondKeeper.id]);
    expect(rejected.error).toBe("Only 1 player(s) allowed in Goalkeeper position");
    expect(rejected.players.map((player) => player.playerId)).toEqual(["p1"]);

    const cleared = selectLineupPlayers(roster, rejected.players, []);
    expect(cleared.error).toBeNull();
    expect(cleared.players).toEqual([]);
  });
});
