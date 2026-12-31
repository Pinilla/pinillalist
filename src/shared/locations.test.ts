import { describe, expect, it } from "vitest";
import {
  groupByLocation,
  inLocationOrder,
  locationLabel,
  locationRank,
  movedBy,
} from "./locations.ts";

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

describe("inLocationOrder", () => {
  it("sorts by location and keeps the given order inside one", () => {
    const items = [
      { name: "Milk", location: "fridge" },
      { name: "Bananas", location: null },
      { name: "Rice", location: "pantry" },
      { name: "Eggs", location: "fridge" },
    ];
    expect(inLocationOrder(items, locations).map((i) => i.name)).toEqual([
      "Rice",
      "Milk",
      "Eggs",
      "Bananas",
    ]);
  });
});

describe("groupByLocation", () => {
  it("puts neighbours in the same location under one label", () => {
    const rice = { location: "pantry" };
    const milk = { location: "fridge" };
    const eggs = { location: "fridge" };
    expect(groupByLocation([rice, milk, eggs], locations)).toEqual([
      { label: "Pantry", items: [rice] },
      { label: "Fridge", items: [milk, eggs] },
    ]);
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
