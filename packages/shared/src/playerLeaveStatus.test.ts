import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { effectivePlayerStatus, isPlayerOnLeave, leavePersistenceFields } from "./playerLeaveStatus.ts";

const base = {
  status: "left" as const,
  statusBeforeLeave: "active" as const,
  leaveStart: "2026-12-10",
  leaveEnd: "2026-12-20",
  injuryArea: "",
  expectedReturnDate: null,
};

describe("effectivePlayerStatus", () => {
  it("shows on leave only during the leave period", () => {
    assert.equal(effectivePlayerStatus(base, "2026-12-09"), "active");
    assert.equal(effectivePlayerStatus(base, "2026-12-15"), "left");
    assert.equal(effectivePlayerStatus(base, "2026-12-21"), "active");
  });

  it("returns to injured after leave when the injury return date is after leave ends", () => {
    const injured = {
      ...base,
      statusBeforeLeave: "injured" as const,
      injuryArea: "Ankle",
      expectedReturnDate: "2026-12-31",
    };
    assert.equal(effectivePlayerStatus(injured, "2026-12-09"), "injured");
    assert.equal(effectivePlayerStatus(injured, "2026-12-15"), "left");
    assert.equal(effectivePlayerStatus(injured, "2026-12-21"), "injured");
  });

  it("treats stored left players without leave dates as on leave", () => {
    assert.equal(
      effectivePlayerStatus({ ...base, leaveStart: null, leaveEnd: null }, "2026-12-15"),
      "left",
    );
  });

  it("flags RSVP blocks only while on leave", () => {
    assert.equal(isPlayerOnLeave(base, "2026-12-09"), false);
    assert.equal(isPlayerOnLeave(base, "2026-12-15"), true);
  });

  it("keeps injury details on leave when the return date is after leave ends", () => {
    const patch = leavePersistenceFields(
      {
        status: "injured",
        injuryArea: "Knee",
        expectedReturnDate: "2026-12-31",
        leaveStart: null,
        leaveEnd: null,
      },
      "2026-12-10",
      "2026-12-20",
    );
    assert.equal(patch.statusBeforeLeave, "injured");
    assert.equal(patch.injuryArea, "Knee");
    assert.equal(patch.expectedReturnDate, "2026-12-31");
  });
});