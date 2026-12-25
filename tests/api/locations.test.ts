import { readFileSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { MIGRATIONS } from "../../src/server/db/index.ts";
import { setup } from "./helpers.ts";

const labels = (body: { label: string }[]) => body.map((l) => l.label);

function databaseBeforeLocations() {
  const db = new Database(":memory:");
  for (const file of [
    "0000_init",
    "0001_drop_buying_amount",
    "0002_grocery_location",
    "0003_recipe_extras",
  ]) {
    runMigration(db, file);
  }
  return db;
}

function runMigration(db: Database.Database, file: string) {
  db.exec(readFileSync(path.join(MIGRATIONS, `${file}.sql`), "utf8"));
}

describe("locations", () => {
  it("starts a new install with a short general list", async () => {
    const { call } = await setup();
    expect(labels((await call("GET", "/api/locations")).body)).toEqual([
      "Bathroom",
      "Pantry",
      "Counter",
      "Fridge",
      "Freezer",
      "Laundry room",
    ]);
  });

  it("keeps the original eleven locations in a database that has groceries", () => {
    const db = databaseBeforeLocations();
    db.exec("INSERT INTO groceries (name, name_key, location) VALUES ('Milk', 'milk', 'fridge')");
    runMigration(db, "0004_locations");
    const keys = db.prepare("SELECT key FROM locations ORDER BY position").pluck().all();
    expect(keys).toHaveLength(11);
    expect(keys[0]).toBe("master_closet");
    expect(keys[8]).toBe("fridge");
  });

  it("adds a location at the end", async () => {
    const { call } = await setup();
    const res = await call("POST", "/api/locations", { label: "  Garage   shelf " });
    expect(res.status).toBe(201);
    expect(labels(res.body).at(-1)).toBe("Garage shelf");
  });

  it("rejects an empty or repeated name", async () => {
    const { call } = await setup();
    expect((await call("POST", "/api/locations", { label: "  " })).status).toBe(409);
    expect((await call("POST", "/api/locations", { label: "pantry" })).status).toBe(409);
    expect((await call("PATCH", "/api/locations/fridge", { label: "Pantry" })).status).toBe(409);
  });

  it("renames a location without moving its groceries", async () => {
    const { call } = await setup();
    const { body: g } = await call("POST", "/api/groceries", { name: "Milk" });
    await call("PATCH", `/api/groceries/${g.id}`, { location: "fridge" });
    const res = await call("PATCH", "/api/locations/fridge", { label: "Garage fridge" });
    expect(labels(res.body)[3]).toBe("Garage fridge");
    expect((await call("GET", "/api/groceries")).body[0].location).toBe("fridge");
  });

  it("puts the locations in a new order", async () => {
    const { call } = await setup();
    const keys = (await call("GET", "/api/locations")).body.map((l: { key: string }) => l.key);
    const res = await call("PUT", "/api/locations/order", { keys: keys.toReversed() });
    expect(labels(res.body)[0]).toBe("Laundry room");
  });

  it("refuses an order that doesn't match the current list", async () => {
    const { call } = await setup();
    expect((await call("PUT", "/api/locations/order", { keys: ["fridge"] })).status).toBe(409);
  });

  it("removes a location and clears it from its groceries", async () => {
    const { call } = await setup();
    const { body: g } = await call("POST", "/api/groceries", { name: "Milk" });
    await call("PATCH", `/api/groceries/${g.id}`, { location: "fridge" });
    const res = await call("DELETE", "/api/locations/fridge");
    expect(labels(res.body)).not.toContain("Fridge");
    expect((await call("GET", "/api/groceries")).body[0].location).toBeNull();
  });
});
