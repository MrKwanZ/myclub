import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { inventoryTypes, inventoryWriteSchema } from "./index.ts";

describe("inventoryWriteSchema", () => {
  it("accepts valid equipment items and defaults empty notes to blank", () => {
    const parsed = inventoryWriteSchema.parse({
      item: "Match Balls",
      type: "Ball",
      quantity: 12,
    });
    assert.deepEqual(parsed, {
      item: "Match Balls",
      type: "Ball",
      quantity: 12,
      notes: "",
    });
  });

  it("supports all five equipment types", () => {
    assert.deepEqual([...inventoryTypes], ["Ball", "Jersey", "Training", "Photography", "Medical"]);
    for (const type of inventoryTypes) {
      const result = inventoryWriteSchema.safeParse({
        item: `${type} Kit`,
        type,
        quantity: 1,
        notes: "",
      });
      assert.equal(result.success, true);
    }
  });

  it("rejects missing item, invalid type, or negative/non-integer quantity", () => {
    assert.equal(
      inventoryWriteSchema.safeParse({ item: "   ", type: "Ball", quantity: 1 }).success,
      false,
    );
    assert.equal(
      inventoryWriteSchema.safeParse({ item: "Cones", type: "Other", quantity: 10 }).success,
      false,
    );
    assert.equal(
      inventoryWriteSchema.safeParse({ item: "Cones", type: "Training", quantity: -1 }).success,
      false,
    );
    assert.equal(
      inventoryWriteSchema.safeParse({ item: "Cones", type: "Training", quantity: 1.5 }).success,
      false,
    );
  });
});
