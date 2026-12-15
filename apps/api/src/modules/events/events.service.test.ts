import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NotFoundException } from "@nestjs/common";
import { EventsService } from "./events.service";

describe("deleteEvent", () => {
  it("rejects an event that is not in the club", async () => {
    const prisma = {
      event: {
        findFirst: async () => null,
        delete: async () => {
          throw new Error("should not delete");
        },
      },
    };
    const service = new EventsService(prisma as never);
    await assert.rejects(
      () => service.deleteEvent("club", "missing"),
      (err: unknown) => {
        assert.ok(err instanceof NotFoundException);
        assert.equal(err.message, "Event not found.");
        return true;
      },
    );
  });

  it("deletes the event that belongs to the club", async () => {
    const deleted: string[] = [];
    const prisma = {
      event: {
        findFirst: async (args: { where: { id: string; clubId: string } }) => {
          assert.deepEqual(args.where, { id: "e1", clubId: "c1" });
          return { id: "e1" };
        },
        delete: async (args: { where: { id: string } }) => {
          deleted.push(args.where.id);
          return { id: args.where.id };
        },
      },
    };
    const service = new EventsService(prisma as never);
    assert.deepEqual(await service.deleteEvent("c1", "e1"), { ok: true });
    assert.deepEqual(deleted, ["e1"]);
  });
});
