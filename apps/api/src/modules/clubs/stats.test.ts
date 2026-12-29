import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { statsFor } from "../../rules";

describe("club stats", () => {
  it("summarizes this year's finished matches and the top scorers and assists", async () => {
    const year = new Date().getFullYear();
    const db = {
      event: {
        findMany: async ({ where }: { where: { date: { gte: Date; lte: Date } } }) => {
          assert.equal(where.date.gte.toISOString().startsWith(`${year}-01-01`), true);
          return [
            { result: "win", scoreFor: 3, scoreAgainst: 1 },
            { result: "loss", scoreFor: 0, scoreAgainst: 2 },
          ];
        },
      },
      player: {
        findMany: async ({ where }: { where: { goals?: { gt: number }; assists?: { gt: number } } }) => {
          if (where.goals) {
            return [
              { id: "p1", name: "Alex", goals: 8 },
              { id: "p2", name: "Sam", goals: 5 },
            ];
          }
          return [{ id: "p2", name: "Sam", assists: 4 }];
        },
      },
    };

    const stats = await statsFor("club-1", db as never);
    assert.equal(stats.period, String(year));
    assert.equal(stats.matchesPlayed, 2);
    assert.equal(stats.winRatio, 50);
    assert.equal(stats.goalsScored, 3);
    assert.equal(stats.goalsConceded, 3);
    assert.equal(stats.averageScoringRatio, 1.5);
    assert.equal(stats.averageConcededRatio, 1.5);
    assert.deepEqual(stats.topScorers, [
      { id: "p1", name: "Alex", total: 8 },
      { id: "p2", name: "Sam", total: 5 },
    ]);
    assert.deepEqual(stats.topAssists, [{ id: "p2", name: "Sam", total: 4 }]);
  });
});
