import { describe, expect, it } from "vitest";
import {
  loadOrder,
  planOrder,
  updateOrder,
  type OrderAction,
  type OrderInputs,
  type OrderState,
} from "./order.ts";
import type { Grocery, ListItem, Recipe } from "./types.ts";

const walmart = {
  store: "walmart" as const,
  storeId: "51259212",
  name: "Onions 3 lb",
  size: "3 lb",
  imageUrl: "",
  soldBy: "each" as const,
};
const onion: Grocery = { id: 1, name: "Onion", unit: "", location: "pantry", product: walmart };
const beef: Grocery = { id: 2, name: "Ground beef", unit: "lb", location: "fridge", product: null };
const tp: Grocery = { id: 3, name: "Toilet paper", unit: "", location: null, product: null };
const groceries = new Map([onion, beef, tp].map((g) => [g.id, g]));

function recipe(id: number, needs: Grocery[]): Recipe {
  return {
    id,
    name: `Recipe ${id}`,
    photo: null,
    collectionIds: [],
    hasExtras: false,
    servings: "",
    prepTime: null,
    cookTime: null,
    steps: [],
    note: "",
    sourceName: "",
    sourceUrl: "",
    rating: null,
    ingredients: needs.map((g) => ({
      kind: "ingredient" as const,
      id: id * 100 + g.id,
      groceryId: g.id,
      groceryName: g.name,
      cookingAmount: "1",
      preparation: "",
      optional: false,
      subRecipe: null,
    })),
  };
}

function essential(g: Grocery): ListItem {
  return {
    id: g.id * 10,
    groceryId: g.id,
    groceryName: g.name,
    amount: null,
    details: "",
    done: false,
  };
}

const chili = recipe(7, [onion, beef]);

function inputs(
  recipes: Recipe[] = [chili],
  essentials: ListItem[] = [essential(tp)],
): OrderInputs {
  return { recipes, essentials, groceries, locations: [] };
}

function apply(state: OrderState, actions: OrderAction[], from = inputs()): OrderState {
  return actions.reduce((s, action) => updateOrder(s, action, planOrder(s, from).check), state);
}

const fresh = () => loadOrder(null);
const answer = (index: number, quantity: number): OrderAction => ({
  type: "answerCard",
  index,
  quantity,
});

describe("planning the order", () => {
  it("walks the stock check through the picked recipes' groceries and the Essentials", () => {
    expect(planOrder(fresh(), inputs()).check.map((c) => c.groceryName)).toEqual([
      "Onion",
      "Ground beef",
      "Toilet paper",
    ]);
  });

  it("buys what the stock check says to buy and skips what's at home", () => {
    const state = apply(fresh(), [answer(0, 1), answer(1, 0), answer(2, 0)]);
    expect(planOrder(state, inputs()).lines).toEqual([
      { groceryId: 1, groceryName: "Onion", quantity: 1, product: walmart },
    ]);
  });

  it("adds a grocery's stock check quantity and its Anything else quantity together", () => {
    const state = apply(fresh(), [
      answer(0, 1),
      answer(1, 0),
      answer(2, 2),
      { type: "addExtra", groceryId: onion.id },
    ]);
    expect(planOrder(state, inputs()).lines.map((l) => [l.groceryName, l.quantity])).toEqual([
      ["Onion", 2],
      ["Toilet paper", 2],
    ]);
  });

  it("forgets answers for groceries the picked recipes no longer need", () => {
    const state = apply(fresh(), [answer(0, 1)]);
    expect(planOrder(state, inputs([], [])).lines).toEqual([]);
  });

  it("leaves out groceries removed on the last step until they're put back", () => {
    const added = apply(fresh(), [
      { type: "addExtra", groceryId: onion.id },
      { type: "addExtra", groceryId: tp.id },
    ]);
    const removed = apply(added, [{ type: "removeLine", groceryId: onion.id }]);
    expect(planOrder(removed, inputs([], [])).lines.map((l) => l.groceryName)).toEqual([
      "Toilet paper",
    ]);
    const putBack = apply(removed, [{ type: "putBack", groceryId: onion.id }]);
    expect(planOrder(putBack, inputs([], [])).lines.map((l) => l.groceryName)).toEqual([
      "Onion",
      "Toilet paper",
    ]);
  });

  it("skips groceries that left the catalog", () => {
    const state = apply(fresh(), [{ type: "addExtra", groceryId: 99 }]);
    expect(planOrder(state, inputs([], [])).lines).toEqual([]);
  });

  it("fills a store cart from lines with a linked product and lists the rest to add by hand", () => {
    const state = apply(fresh(), [answer(0, 2), answer(1, 1), answer(2, 0)]);
    const { carts } = planOrder(state, inputs());
    expect(carts.carts.map((c) => c.url)).toEqual([
      "https://www.walmart.com/sc/cart/addToCart?items=51259212_2",
    ]);
    expect(carts.unlinked.map((l) => l.groceryName)).toEqual(["Ground beef"]);
  });
});

describe("the stock check step", () => {
  it("has nothing to check without recipes or Essentials", () => {
    expect(planOrder(fresh(), inputs([], [])).stockCheck).toEqual({ kind: "empty" });
  });

  it("opens on the first unanswered card, or the first card when all are answered, never the summary", () => {
    let state = apply(fresh(), [answer(0, 1), { type: "goToStep", step: 1 }]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({
      kind: "card",
      index: 1,
      allAnswered: false,
    });
    state = apply(state, [answer(1, 0), answer(2, 0), { type: "goToStep", step: 1 }]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({
      kind: "card",
      index: 0,
      allAnswered: true,
    });
  });

  it("moves to the next card after an answer, even one answered before, and shows the summary after the last", () => {
    let state = apply(fresh(), [
      answer(0, 1),
      answer(1, 1),
      answer(2, 1),
      { type: "showCard", index: 0 },
      answer(0, 2),
    ]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({
      kind: "card",
      index: 1,
      allAnswered: true,
    });
    state = apply(state, [answer(1, 0), answer(2, 0)]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({ kind: "summary", buying: 1 });
  });

  it("goes back to a card still unanswered after the last one", () => {
    const state = apply(fresh(), [answer(2, 1)]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({
      kind: "card",
      index: 0,
      allAnswered: false,
    });
  });

  it("jumps to the first new card when the picked recipes finish loading", () => {
    const onlyEssentials = inputs([], [essential(beef), essential(tp)]);
    let state = apply(
      fresh(),
      [{ type: "goToStep", step: 1 }, answer(0, 0), answer(1, 0)],
      onlyEssentials,
    );
    expect(planOrder(state, onlyEssentials).stockCheck).toEqual({ kind: "summary", buying: 0 });
    state = apply(state, [{ type: "cardsChanged" }]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({
      kind: "card",
      index: 0,
      allAnswered: false,
    });
  });

  it("stays on an unanswered card when the cards change", () => {
    const state = apply(fresh(), [
      { type: "goToStep", step: 1 },
      answer(0, 1),
      { type: "cardsChanged" },
    ]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({
      kind: "card",
      index: 1,
      allAnswered: false,
    });
  });

  it("ignores changed cards on the other steps", () => {
    const state = apply(fresh(), [answer(0, 1), { type: "showCard", index: 2 }]);
    expect(apply(state, [{ type: "cardsChanged" }])).toBe(state);
  });
});

describe("ignoring the Essentials", () => {
  const names = (state: OrderState, from = inputs()) =>
    planOrder(state, from).check.map((c) => c.groceryName);

  it("takes groceries that are only Essentials out of the stock check", () => {
    expect(names(apply(fresh(), [{ type: "ignoreEssentials" }]))).toEqual(["Onion", "Ground beef"]);
  });

  it("keeps an Essential that a picked recipe needs", () => {
    const from = inputs([chili], [essential(onion), essential(tp)]);
    expect(names(apply(fresh(), [{ type: "ignoreEssentials" }], from), from)).toEqual([
      "Onion",
      "Ground beef",
    ]);
  });

  it("leaves Essentials already marked to buy out of the order", () => {
    const state = apply(fresh(), [
      answer(0, 1),
      answer(1, 0),
      answer(2, 2),
      { type: "ignoreEssentials" },
    ]);
    expect(planOrder(state, inputs()).lines.map((l) => l.groceryName)).toEqual(["Onion"]);
  });

  it("brings the Essentials and their answers back when they're included again", () => {
    const state = apply(fresh(), [
      answer(2, 2),
      { type: "ignoreEssentials" },
      { type: "includeEssentials" },
    ]);
    expect(names(state)).toEqual(["Onion", "Ground beef", "Toilet paper"]);
    expect(planOrder(state, inputs()).lines.map((l) => [l.groceryName, l.quantity])).toEqual([
      ["Toilet paper", 2],
    ]);
  });

  it("moves to the first grocery not checked yet", () => {
    const state = apply(fresh(), [
      { type: "goToStep", step: 1 },
      answer(0, 1),
      { type: "ignoreEssentials" },
      { type: "cardsChanged" },
    ]);
    expect(planOrder(state, inputs()).stockCheck).toMatchObject({ kind: "card", index: 1 });
  });

  it("shows the summary when every remaining grocery is answered", () => {
    const state = apply(fresh(), [
      { type: "goToStep", step: 1 },
      answer(0, 1),
      answer(1, 0),
      { type: "ignoreEssentials" },
      { type: "cardsChanged" },
    ]);
    expect(planOrder(state, inputs()).stockCheck).toEqual({ kind: "summary", buying: 1 });
  });

  it("includes the Essentials again in a new order", () => {
    const state = apply(fresh(), [{ type: "ignoreEssentials" }, { type: "startOver" }]);
    expect(names(state)).toContain("Toilet paper");
  });

  it("includes the Essentials in an order saved before they could be ignored", () => {
    const { ignoresEssentials: _missing, ...older } = fresh();
    expect(loadOrder(JSON.stringify(older)).ignoresEssentials).toBe(false);
  });
});

describe("shopping in the store", () => {
  const from: OrderInputs = {
    ...inputs(),
    locations: [
      { key: "fridge", label: "Fridge" },
      { key: "pantry", label: "Pantry" },
    ],
  };
  const buyingAll = () => apply(fresh(), [answer(0, 2), answer(1, 1), answer(2, 3)], from);
  const toFind = (state: OrderState) =>
    planOrder(state, from).trip.toFind.map((group) => [
      group.label,
      group.items.map((item) => item.groceryName),
    ]);
  const inCart = (state: OrderState) =>
    planOrder(state, from).trip.inCart.map((item) => item.groceryName);

  it("lists everything to buy by location, with or without a linked product", () => {
    expect(toFind(buyingAll())).toEqual([
      ["Fridge", ["Ground beef"]],
      ["Pantry", ["Onion"]],
      ["Other", ["Toilet paper"]],
    ]);
  });

  it("shows how many to buy and which recipes need it", () => {
    const [beefItem] = planOrder(buyingAll(), from).trip.toFind[0]!.items;
    expect(beefItem).toMatchObject({
      quantity: 2,
      uses: [{ recipeName: "Recipe 7", cookingAmount: "1" }],
    });
  });

  it("moves a ticked grocery into the cart and counts what's left", () => {
    const state = apply(buyingAll(), [{ type: "putInCart", groceryId: beef.id }], from);
    expect(toFind(state)).toEqual([
      ["Pantry", ["Onion"]],
      ["Other", ["Toilet paper"]],
    ]);
    expect(inCart(state)).toEqual(["Ground beef"]);
    expect(planOrder(state, from).trip.left).toBe(2);
  });

  it("puts a grocery back on the list when it's taken out of the cart", () => {
    const state = apply(
      buyingAll(),
      [
        { type: "putInCart", groceryId: beef.id },
        { type: "takeOutOfCart", groceryId: beef.id },
      ],
      from,
    );
    expect(toFind(state)).toEqual(toFind(buyingAll()));
    expect(inCart(state)).toEqual([]);
  });

  it("keeps ticked groceries in the store cart links", () => {
    const before = planOrder(buyingAll(), from).carts;
    const state = apply(buyingAll(), [{ type: "putInCart", groceryId: onion.id }], from);
    expect(planOrder(state, from).carts).toEqual(before);
  });

  it("switches between shopping in the store and filling carts", () => {
    const shopping = apply(fresh(), [{ type: "shopInStore" }]);
    expect(shopping.shopsInStore).toBe(true);
    expect(apply(shopping, [{ type: "fillCarts" }]).shopsInStore).toBe(false);
  });

  it("starts with an empty cart in an order saved before store shopping", () => {
    const { shopsInStore: _view, inCart: _cart, ...older } = fresh();
    expect(loadOrder(JSON.stringify(older))).toMatchObject({ shopsInStore: false, inCart: [] });
  });
});

describe("changing the order", () => {
  it("keeps the step between the first and the last", () => {
    expect(apply(fresh(), [{ type: "goToStep", step: 9 }]).step).toBe(3);
    expect(apply(fresh(), [{ type: "goToStep", step: -1 }]).step).toBe(0);
  });

  it("toggles recipes in the order picked", () => {
    const state = apply(fresh(), [
      { type: "toggleRecipe", recipeId: 5 },
      { type: "toggleRecipe", recipeId: 2 },
    ]);
    expect(state.recipeIds).toEqual([5, 2]);
    expect(apply(state, [{ type: "toggleRecipe", recipeId: 5 }]).recipeIds).toEqual([2]);
  });

  it("keeps the choices made when picking a recipe, and drops them when it's unpicked", () => {
    const choice = { optional: [41] };
    let state = apply(fresh(), [{ type: "pickRecipe", recipeId: 5, choice, nested: [] }]);
    expect(state.recipeIds).toEqual([5]);
    expect(state.choices).toEqual({ "5": choice });
    state = apply(state, [
      { type: "pickRecipe", recipeId: 5, choice: { optional: [] }, nested: [] },
    ]);
    expect(state.recipeIds).toEqual([5]);
    expect(state.choices["5"]!.optional).toEqual([]);
    state = apply(state, [{ type: "unpickRecipe", recipeId: 5 }]);
    expect(state.recipeIds).toEqual([]);
    expect(state.choices).toEqual({});
  });

  it("picks a recipe it's made from when the answer is to make it", () => {
    const state = apply(fresh(), [
      {
        type: "pickRecipe",
        recipeId: 5,
        choice: { optional: [] },
        nested: [{ recipeId: 9, make: true }],
      },
    ]);
    expect(state.recipeIds).toEqual([5, 9]);
  });

  it("keeps the choices of a recipe it's made from that was already picked", () => {
    const state = apply(fresh(), [
      { type: "pickRecipe", recipeId: 9, choice: { optional: [91] }, nested: [] },
      {
        type: "pickRecipe",
        recipeId: 5,
        choice: { optional: [] },
        nested: [{ recipeId: 9, make: true }],
      },
    ]);
    expect(state.recipeIds).toEqual([9, 5]);
    expect(state.choices["9"]).toEqual({ optional: [91] });
  });

  it("unpicks a recipe it's made from when the answer is not to make it", () => {
    const state = apply(fresh(), [
      {
        type: "pickRecipe",
        recipeId: 5,
        choice: { optional: [] },
        nested: [{ recipeId: 9, make: true }],
      },
      {
        type: "pickRecipe",
        recipeId: 5,
        choice: { optional: [] },
        nested: [{ recipeId: 9, make: false }],
      },
    ]);
    expect(state.recipeIds).toEqual([5]);
  });

  it("sets and clears an Anything else quantity", () => {
    let state = apply(fresh(), [
      { type: "addExtra", groceryId: tp.id },
      { type: "addExtra", groceryId: tp.id },
    ]);
    expect(state.extras).toEqual({ "3": 2 });
    state = apply(state, [{ type: "setExtra", groceryId: tp.id, quantity: 0 }]);
    expect(state.extras).toEqual({});
  });

  it("remembers each store's cart once", () => {
    const state = apply(fresh(), [
      { type: "cartSent", store: "walmart" },
      { type: "cartSent", store: "walmart" },
    ]);
    expect(state.sent).toEqual(["walmart"]);
  });

  it("starts over with an empty order", () => {
    const state = apply(fresh(), [
      { type: "toggleRecipe", recipeId: 5 },
      { type: "goToStep", step: 3 },
      { type: "startOver" },
    ]);
    expect(state).toEqual(fresh());
  });
});

describe("loading a saved order", () => {
  it("drops the make, buy or have answers an older order saved", () => {
    const saved = {
      version: 3,
      recipeIds: [5],
      choices: { "5": { optional: [41], subRecipes: { "50": "buy" } } },
    };
    expect(loadOrder(JSON.stringify(saved)).choices).toEqual({ "5": { optional: [41] } });
  });

  it("starts fresh from missing or broken saved state", () => {
    expect(loadOrder("{not json")).toEqual(fresh());
    expect(loadOrder(JSON.stringify({ version: 0, step: 3 }))).toEqual(fresh());
    expect(loadOrder(JSON.stringify({ version: 3, step: 2 })).step).toBe(2);
  });

  it("turns an older order's single collection filter into a list", () => {
    expect(
      loadOrder(JSON.stringify({ version: 3, collectionFilter: 4 })).collectionFilters,
    ).toEqual([4]);
    expect(
      loadOrder(JSON.stringify({ version: 3, collectionFilter: null })).collectionFilters,
    ).toEqual([]);
    expect(
      loadOrder(JSON.stringify({ version: 2, collectionFilter: 7 })).collectionFilters,
    ).toEqual([7]);
    expect(
      "collectionFilter" in loadOrder(JSON.stringify({ version: 3, collectionFilter: 4 })),
    ).toBe(false);
  });

  it("keeps the answers of an order saved before quantities replaced the three choices", () => {
    const old = {
      version: 1,
      step: 1,
      recipeIds: [4],
      stock: {
        "1": { choice: "have" },
        "2": { choice: "all", quantity: 2 },
        "3": { choice: "some", buyAmount: 1, quantity: 3 },
      },
    };
    const state = loadOrder(JSON.stringify(old));
    expect(state.version).toBe(3);
    expect(state.recipeIds).toEqual([4]);
    expect(state.stock).toEqual({ "1": 0, "2": 2, "3": 3 });
  });

  it("moves a version 2 order's Essentials into the stock check and renumbers its steps", () => {
    const old = {
      version: 2,
      step: 3,
      stock: { "1": 1 },
      stockReviewed: true,
      essentials: { "3": 2, "1": 1 },
      extras: { "5": 1 },
    };
    const state = loadOrder(JSON.stringify(old));
    expect(state.version).toBe(3);
    expect(state.step).toBe(2);
    expect(state.stock).toEqual({ "1": 2, "3": 2 });
    expect(state.extras).toEqual({ "5": 1 });
    expect(state.stockReviewed).toBe(false);
    expect("essentials" in state).toBe(false);
    expect(loadOrder(JSON.stringify({ version: 2, step: 2 })).step).toBe(1);
    expect(loadOrder(JSON.stringify({ version: 2, step: 4 })).step).toBe(3);
  });
});
