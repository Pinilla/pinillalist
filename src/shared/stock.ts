import { inLocationOrder, type HomeLocation } from "./locations.ts";
import type { IngredientUse, MergedItem } from "./merge.ts";
import type { Grocery, ListItem } from "./types.ts";

export interface CheckItem {
  groceryId: number;
  groceryName: string;
  location: string | null;
  uses: IngredientUse[];
  essential: { details: string } | null;
  start: number;
}

export function buildStockCheck(
  merged: MergedItem[],
  essentials: ListItem[],
  groceries: Map<number, Grocery>,
  locations: HomeLocation[],
): CheckItem[] {
  const items = new Map<number, CheckItem>();
  for (const m of merged) {
    items.set(m.groceryId, {
      groceryId: m.groceryId,
      groceryName: m.groceryName,
      location: groceries.get(m.groceryId)?.location ?? null,
      uses: m.uses,
      essential: null,
      start: 1,
    });
  }
  for (const e of essentials) {
    const existing = items.get(e.groceryId);
    if (existing) {
      existing.essential = { details: e.details };
      continue;
    }
    const grocery = groceries.get(e.groceryId);
    items.set(e.groceryId, {
      groceryId: e.groceryId,
      groceryName: grocery?.name ?? e.groceryName,
      location: grocery?.location ?? null,
      uses: [],
      essential: { details: e.details },
      start: 0,
    });
  }
  return inLocationOrder([...items.values()], locations);
}
