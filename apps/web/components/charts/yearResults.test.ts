import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { yearResultPieData, yearResultSlices } from "./yearResults";

describe("yearResultSlices", () => {
  it("labels each hovered slice as win, draw, or loss games", () => {
    const slices = yearResultSlices(6, 1, 2);
    assert.deepEqual(
      slices.map((slice) => slice.gamesLabel),
      ["6 win games", "1 draw game", "2 loss games"],
    );
    assert.deepEqual(
      slices.map((slice) => slice.name),
      ["Wins", "Draws", "Losses"],
    );
  });

  it("keeps each part's color when a result count is zero", () => {
    const slices = yearResultSlices(4, 0, 3);
    assert.equal(slices.find((slice) => slice.name === "Losses")?.fill, "#d31515");
    assert.equal(slices.find((slice) => slice.name === "Draws")?.fill, "#8a8a8a");
    assert.deepEqual(
      yearResultPieData(slices).map((slice) => slice.name),
      ["Wins", "Losses"],
    );
  });
});
