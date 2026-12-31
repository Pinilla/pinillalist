import type { OrderLine } from "./carts.ts";
import {
  groupByLocation,
  inLocationOrder,
  type HomeLocation,
  type LocationGroup,
} from "./locations.ts";
import type { IngredientUse } from "./merge.ts";
import type { CheckItem } from "./stock.ts";
import type { Grocery } from "./types.ts";

export interface ShoppingItem extends OrderLine {
  location: string | null;
  uses: IngredientUse[];
}

export interface ShoppingTrip {
  toFind: LocationGroup<ShoppingItem>[];
  inCart: ShoppingItem[];
  left: number;
}

export function planShoppingTrip(
  lines: OrderLine[],
  check: CheckItem[],
  inCartIds: number[],
  groceries: Map<number, Grocery>,
  locations: HomeLocation[],
): ShoppingTrip {
  const usesOf = new Map(check.map((item) => [item.groceryId, item.uses]));
  const items = lines.map((line) => ({
    ...line,
    location: groceries.get(line.groceryId)?.location ?? null,
    uses: usesOf.get(line.groceryId) ?? [],
  }));
  const toFind = items.filter((item) => !inCartIds.includes(item.groceryId));
  return {
    toFind: groupByLocation(inLocationOrder(toFind, locations), locations),
    inCart: items.filter((item) => inCartIds.includes(item.groceryId)),
    left: toFind.length,
  };
}
