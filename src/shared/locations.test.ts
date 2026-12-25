import { describe, expect, it } from "vitest";
import { locationLabel, locationRank, movedBy } from "./locations.ts";

const locations = [
  { key: "pantry", label: "Pantry" },
  { key: "fridge", label: "Fridge" },
];

describe("locationLabel", () => {
  it("calls a missing location Other", () => {
    expect(locationLabel(locations, "fridge")).toBe("Fridge");
    expect(locationLabel(locations, null)).toBe("Other");
    expect(locationLabel(locations, "garage")).toBe("Other");
  });
});

describe("locationRank", () => {
  it("ranks a missing location last", () => {
    expect(locationRank(locations, "fridge")).toBe(1);
    expect(locationRank(locations, null)).toBe(2);
  });
});

describe("movedBy", () => {
  it("moves a key up or down", () => {
    expect(movedBy(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(movedBy(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"]);
  });

  it("leaves the order alone at either end", () => {
    expect(movedBy(["a", "b"], "a", -1)).toEqual(["a", "b"]);
    expect(movedBy(["a", "b"], "b", 1)).toEqual(["a", "b"]);
  });
});
