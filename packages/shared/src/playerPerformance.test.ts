import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { playerPatchSchema, playerWriteSchema } from "./index.ts";

describe("player performance comments and goals schemas", () => {
  it("defaults comments and performanceGoals to empty string on create", () => {
    const parsed = playerWriteSchema.parse({ name: "Alex Forward" });
    assert.equal(parsed.comments, "");
    assert.equal(parsed.performanceGoals, "");
  });

  it("trims and accepts comments and performanceGoals on create and patch", () => {
    const created = playerWriteSchema.parse({
      name: "Alex Forward",
      comments: "  Strong finishing in tight spaces.  ",
      performanceGoals: "  Score 15 goals this season.  ",
    });
    assert.equal(created.comments, "Strong finishing in tight spaces.");
    assert.equal(created.performanceGoals, "Score 15 goals this season.");

    const patched = playerPatchSchema.parse({
      comments: "  Updated coach notes. ",
      performanceGoals: "  Improve weak foot. ",
    });
    assert.equal(patched.comments, "Updated coach notes.");
    assert.equal(patched.performanceGoals, "Improve weak foot.");
  });

  it("rejects comments or performanceGoals longer than 4000 characters", () => {
    const tooLong = "a".repeat(4001);
    assert.equal(
      playerWriteSchema.safeParse({ name: "Alex", comments: tooLong }).success,
      false,
    );
    assert.equal(
      playerPatchSchema.safeParse({ performanceGoals: tooLong }).success,
      false,
    );
  });
});
