import { randomUUID } from "node:crypto";
import { asc, eq, max } from "drizzle-orm";
import type { HomeLocation } from "../shared/locations.ts";
import type { Db } from "./db/index.ts";
import { groceries, locations } from "./db/schema.ts";
import { Conflict, NotFound } from "./repo.ts";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Conn = Db | Tx;

export function listLocations(db: Conn): HomeLocation[] {
  return db
    .select({ key: locations.key, label: locations.label })
    .from(locations)
    .orderBy(asc(locations.position))
    .all();
}

export function hasLocation(db: Conn, key: string): boolean {
  return listLocations(db).some((l) => l.key === key);
}

export function addLocation(db: Db, label: string): HomeLocation[] {
  return db.transaction((tx) => {
    const clean = freeLabel(tx, label);
    tx.insert(locations)
      .values({ key: randomUUID(), label: clean, position: nextPosition(tx) })
      .run();
    return listLocations(tx);
  });
}

export function renameLocation(db: Db, key: string, label: string): HomeLocation[] {
  return db.transaction((tx) => {
    requireLocation(tx, key);
    tx.update(locations)
      .set({ label: freeLabel(tx, label, key) })
      .where(eq(locations.key, key))
      .run();
    return listLocations(tx);
  });
}

export function orderLocations(db: Db, keys: string[]): HomeLocation[] {
  return db.transaction((tx) => {
    requireSameKeys(listLocations(tx), keys);
    keys.forEach((key, position) => {
      tx.update(locations).set({ position }).where(eq(locations.key, key)).run();
    });
    return listLocations(tx);
  });
}

export function removeLocation(db: Db, key: string): HomeLocation[] {
  return db.transaction((tx) => {
    requireLocation(tx, key);
    tx.update(groceries).set({ location: null }).where(eq(groceries.location, key)).run();
    tx.delete(locations).where(eq(locations.key, key)).run();
    return listLocations(tx);
  });
}

function requireLocation(db: Conn, key: string) {
  if (!hasLocation(db, key)) {
    throw new NotFound("That location was removed.");
  }
}

function requireSameKeys(current: HomeLocation[], keys: string[]) {
  const wanted = new Set(keys);
  const same =
    keys.length === current.length &&
    wanted.size === keys.length &&
    current.every((l) => wanted.has(l.key));
  if (!same) {
    throw new Conflict("The locations changed on another phone. Try again.");
  }
}

function freeLabel(db: Conn, label: string, ownKey?: string): string {
  const clean = label.replace(/\s+/g, " ").trim();
  if (!clean) {
    throw new Conflict("A location needs a name.");
  }
  const taken = listLocations(db).find(
    (l) => l.key !== ownKey && l.label.toLowerCase() === clean.toLowerCase(),
  );
  if (taken) {
    throw new Conflict(`"${taken.label}" is already on the list.`);
  }
  return clean;
}

function nextPosition(db: Conn): number {
  const last = db
    .select({ position: max(locations.position) })
    .from(locations)
    .get();
  return (last?.position ?? -1) + 1;
}
