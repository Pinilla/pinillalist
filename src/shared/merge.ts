import type { RecipeChoice } from "./order.ts";
import type { Grocery, IngredientRow, Recipe } from "./types.ts";

export interface IngredientUse {
  recipeId: number;
  recipeName: string;
  ingredientId: number;
  cookingAmount: string;
  preparation: string;
}

export interface MergedItem {
  groceryId: number;
  groceryName: string;
  uses: IngredientUse[];
}

export function mergeIngredients(
  recipes: Recipe[],
  groceries: Map<number, Grocery>,
  choices: Record<string, RecipeChoice> = {},
): MergedItem[] {
  const items = new Map<number, MergedItem>();
  for (const recipe of recipes) {
    for (const need of recipeNeeds(recipe, choices[recipe.id])) {
      const item = items.get(need.groceryId) ?? {
        groceryId: need.groceryId,
        groceryName: groceries.get(need.groceryId)?.name ?? need.groceryName,
        uses: [],
      };
      item.uses.push(need.use);
      items.set(need.groceryId, item);
    }
  }
  return [...items.values()];
}

type IngredientLine = Extract<IngredientRow, { kind: "ingredient" }>;
type Need = { groceryId: number; groceryName: string; use: IngredientUse };

function recipeNeeds(recipe: Recipe, choice: RecipeChoice | undefined): Need[] {
  return ingredientLines(recipe)
    .filter((row) => !row.subRecipe && isWanted(row, choice))
    .map((row) => need(recipe, row));
}

function isWanted(row: IngredientLine, choice: RecipeChoice | undefined): boolean {
  return !row.optional || (choice?.optional.includes(row.id) ?? false);
}

function need(recipe: Recipe, row: IngredientLine): Need {
  return {
    groceryId: row.groceryId,
    groceryName: row.groceryName,
    use: {
      recipeId: recipe.id,
      recipeName: recipe.name,
      ingredientId: row.id,
      cookingAmount: row.cookingAmount,
      preparation: row.preparation,
    },
  };
}

function ingredientLines(recipe: Recipe): IngredientLine[] {
  return recipe.ingredients.flatMap((row) => (row.kind === "ingredient" ? [row] : []));
}
