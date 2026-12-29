import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ClubsService } from "./clubs.service";

describe("inventory import", () => {
  it("creates inventory items from the import payload", async () => {
    const created: Array<{ clubId: string; item: string; type: string; quantity: number; notes: string }> = [];
    const tx = {
      player: { findMany: async () => [] },
      event: { findMany: async () => [], createMany: async () => ({ count: 0 }) },
      attendance: { createMany: async () => ({ count: 0 }) },
      transaction: { createMany: async () => ({ count: 0 }) },
      inventoryItem: {
        createMany: async ({ data }: { data: typeof created }) => {
          created.push(...data);
          return { count: data.length };
        },
      },
    };
    const prisma = {
      $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
    };
    const service = new ClubsService(prisma as never);
    const result = await service.importClubData("c1", {
      inventory: [{ item: "Match Balls", type: "Ball", quantity: 12, notes: "Size 5" }],
    });
    assert.deepEqual(result, { imported: { players: 0, transactions: 0, events: 0, inventory: 1 } });
    assert.deepEqual(created, [
      { clubId: "c1", item: "Match Balls", type: "Ball", quantity: 12, notes: "Size 5" },
    ]);
  });
});
