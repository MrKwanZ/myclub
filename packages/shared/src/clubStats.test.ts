import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clubPerformance } from "./clubStats.ts";

describe("club performance", () => {
  it("counts matches, win ratio, and scoring ratios from finished results", () => {
    const stats = clubPerformance([
      { result: "win", scoreFor: 3, scoreAgainst: 1 },
      { result: "draw", scoreFor: 2, scoreAgainst: 2 },
      { result: "loss", scoreFor: 0, scoreAgainst: 1 },
      { result: null, scoreFor: null, scoreAgainst: null },
    ]);
    assert.equal(stats.matchesPlayed, 3);
    assert.equal(stats.wins, 1);
    assert.equal(stats.draws, 1);
    assert.equal(stats.losses, 1);
    assert.equal(stats.winRatio, 33.3);
    assert.equal(stats.goalsScored, 5);
    assert.equal(stats.goalsConceded, 4);
    assert.equal(stats.averageScoringRatio, 1.7);
    assert.equal(stats.averageConcededRatio, 1.3);
  });

  it("returns zeros when the club has no finished matches", () => {
    const stats = clubPerformance([]);
    assert.equal(stats.matchesPlayed, 0);
    assert.equal(stats.winRatio, 0);
    assert.equal(stats.averageScoringRatio, 0);
    assert.equal(stats.averageConcededRatio, 0);
  });
});
