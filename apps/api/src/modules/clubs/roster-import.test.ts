import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PlayerWrite, RosterImportRow } from "@myclub/shared";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { ClubsService } from "./clubs.service";
import { planRosterImport, type RosterShirtPlayer } from "./roster-import";
import { PlayersService } from "../players/players.service";

function shirtPlayer(overrides: Partial<RosterShirtPlayer> & Pick<RosterShirtPlayer, "id" | "shirtNumber">): RosterShirtPlayer {
  return {
    name: "Alex Keeper",
    status: "active",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function row(overrides: Partial<RosterImportRow> & Pick<RosterImportRow, "name">): RosterImportRow {
  return { shirtNumber: null, ...overrides };
}

describe("planRosterImport", () => {
  const existing = shirtPlayer({
    id: "newest",
    name: "Alex Keeper",
    shirtNumber: 9,
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
  });
  const older = shirtPlayer({
    id: "older",
    name: "Old Alex",
    shirtNumber: 9,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  });

  it("matches a shirt number even when the imported name is different", () => {
    const incoming = row({ name: "New Keeper", shirtNumber: 9, position: "Defender" });
    const plan = planRosterImport([incoming], [existing]);
    assert.equal(plan.matches.get(incoming)?.id, "newest");
    assert.deepEqual(plan.olderDuplicateIds, []);
  });

  it("does not match a different shirt number that reuses a name", () => {
    const incoming = row({ name: "Alex Keeper", shirtNumber: 23 });
    const plan = planRosterImport([incoming], [existing]);
    assert.equal(plan.matches.size, 0);
  });

  it("keeps the newest player for a duplicated shirt number and marks the older one for removal", () => {
    const sameTime = shirtPlayer({
      id: "aaa",
      shirtNumber: 4,
      createdAt: new Date("2026-02-01T00:00:00.000Z"),
    });
    const sameTimeNewerId = shirtPlayer({
      id: "zzz",
      shirtNumber: 4,
      createdAt: new Date("2026-02-01T00:00:00.000Z"),
    });
    const shirtNine = row({ name: "Imported", shirtNumber: 9 });
    const shirtFour = row({ name: "Four", shirtNumber: 4 });
    const plan = planRosterImport([shirtNine, shirtFour], [older, existing, sameTime, sameTimeNewerId]);
    assert.equal(plan.matches.get(shirtNine)?.id, "newest");
    assert.equal(plan.matches.get(shirtFour)?.id, "zzz");
    assert.deepEqual(plan.olderDuplicateIds, ["older", "aaa"]);
  });

  it("rejects two CSV rows that share a shirt number", () => {
    assert.throws(
      () => planRosterImport(
        [row({ name: "Alex", shirtNumber: 0 }), row({ name: "Bea", shirtNumber: 0 })],
        [],
      ),
      (error: unknown) => error instanceof BadRequestException && /shirt number 0/.test(error.message),
    );
  });

  it("leaves players without a shirt number unmatched", () => {
    const incoming = row({ name: "Alex Keeper" });
    const plan = planRosterImport([incoming], [existing]);
    assert.equal(plan.matches.size, 0);
  });
});

type StoredPlayer = {
  id: string;
  clubId: string;
  name: string;
  shirtNumber: number | null;
  status: string;
  createdAt: Date;
  position: string;
  contact: string;
};

function memoryClub(initial: StoredPlayer[]) {
  const players = initial.map((player) => ({ ...player }));
  const tx = {
    player: {
      findMany: async ({ where }: { where: { clubId: string; shirtNumber?: { in: number[] }; status?: { in: string[] } } }) => {
        return players.filter((player) => {
          if (player.clubId !== where.clubId) return false;
          if (where.shirtNumber && (player.shirtNumber == null || !where.shirtNumber.in.includes(player.shirtNumber))) return false;
          if (where.status && !where.status.in.includes(player.status)) return false;
          return true;
        });
      },
      update: async ({ where, data }: { where: { id: string; clubId: string }; data: Partial<StoredPlayer> }) => {
        const player = players.find((item) => item.id === where.id && item.clubId === where.clubId);
        if (!player) throw new Error(`Missing player ${where.id}`);
        Object.assign(player, data);
        return player;
      },
      deleteMany: async ({ where }: { where: { clubId: string; id: { in: string[] } } }) => {
        const ids = new Set(where.id.in);
        for (let index = players.length - 1; index >= 0; index -= 1) {
          const player = players[index];
          if (player && player.clubId === where.clubId && ids.has(player.id)) players.splice(index, 1);
        }
        return { count: ids.size };
      },
      createMany: async ({ data }: { data: Array<Partial<StoredPlayer> & { name: string; clubId: string }> }) => {
        for (const item of data) {
          players.push({
            id: `created-${players.length + 1}`,
            clubId: item.clubId,
            name: item.name,
            shirtNumber: item.shirtNumber ?? null,
            status: item.status ?? "active",
            createdAt: new Date("2026-04-01T00:00:00.000Z"),
            position: item.position ?? "",
            contact: item.contact ?? "",
          });
        }
        return { count: data.length };
      },
    },
    event: { findMany: async () => [], createMany: async () => ({ count: 0 }) },
    attendance: { createMany: async () => ({ count: 0 }) },
    transaction: { createMany: async () => ({ count: 0 }) },
  };
  const prisma = {
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  };
  return { service: new ClubsService(prisma as never), players };
}

describe("roster import shirt-number check", () => {
  const older: StoredPlayer = {
    id: "older",
    clubId: "c1",
    name: "Old Alex",
    shirtNumber: 9,
    status: "active",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    position: "Forward",
    contact: "",
  };
  const newest: StoredPlayer = {
    id: "newest",
    clubId: "c1",
    name: "Alex Keeper",
    shirtNumber: 9,
    status: "active",
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    position: "Goalkeeper",
    contact: "555-0101",
  };

  it("asks to update instead of creating a player when the shirt number already exists", async () => {
    const { service, players } = memoryClub([older, newest]);
    const result = await service.importClubData("c1", {
      players: [{ name: "Renamed Keeper", shirtNumber: 9, position: "Defender" }],
    });
    assert.deepEqual(result, {
      duplicatePlayers: [{ id: "newest", name: "Alex Keeper", shirtNumber: 9 }],
    });
    assert.equal(players.length, 2);
    assert.equal(players.find((player) => player.id === "newest")?.name, "Alex Keeper");
  });

  it("updates the newest player, removes the older duplicate, and creates a new shirt number", async () => {
    const { service, players } = memoryClub([older, newest]);
    const result = await service.importClubData("c1", {
      players: [
        { name: "Renamed Keeper", shirtNumber: 9, position: "Defender" },
        { name: "Alex Keeper", shirtNumber: 23 },
      ],
      confirmedPlayerIds: ["newest"],
    });
    assert.deepEqual(result, { imported: { players: 2, transactions: 0, events: 0, inventory: 0 } });
    assert.equal(players.some((player) => player.id === "older"), false);
    const updated = players.find((player) => player.id === "newest");
    assert.equal(updated?.name, "Renamed Keeper");
    assert.equal(updated?.position, "Defender");
    assert.equal(updated?.contact, "555-0101");
    assert.equal(updated?.shirtNumber, 9);
    assert.equal(players.filter((player) => player.shirtNumber === 9).length, 1);
    assert.equal(players.some((player) => player.name === "Alex Keeper" && player.shirtNumber === 23), true);
  });

  it("does not save anything when the CSV repeats a shirt number", async () => {
    const { service, players } = memoryClub([newest]);
    await assert.rejects(
      () => service.importClubData("c1", {
        players: [
          { name: "Alex", shirtNumber: 9 },
          { name: "Bea", shirtNumber: 9 },
        ],
        confirmedPlayerIds: [],
      }),
      (error: unknown) => error instanceof BadRequestException,
    );
    assert.equal(players.length, 1);
    assert.equal(players[0]?.name, "Alex Keeper");
  });
});

describe("player shirt numbers stay unique", () => {
  it("rejects a new player that reuses a shirt number", async () => {
    const prisma = {
      player: {
        findFirst: async () => ({ id: "existing" }),
      },
    };
    const service = new PlayersService(prisma as never);
    const body: PlayerWrite = {
      name: "Other Keeper",
      position: "Goalkeeper",
      shirtNumber: 9,
      contact: "",
      status: "active",
      goals: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      playedMinutes: 0,
      saves: 0,
      comments: "",
      performanceGoals: "",
      injuryArea: "",
    };
    await assert.rejects(
      () => service.createPlayer("c1", body),
      (error: unknown) => error instanceof ConflictException && /Shirt number 9 is already used/.test(error.message),
    );
  });
});
