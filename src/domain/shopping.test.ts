import { describe, expect, it } from "vitest";
import { buildShoppingList } from "./shopping";
import type { Ingredient, Recipe } from "./types";

function recipe(name: string, makes: number, ingredients: Omit<Ingredient, "id">[]): Recipe {
  return {
    id: name,
    name,
    yield: { quantity: makes, label: "things" },
    ingredients: ingredients.map((i, n) => ({ ...i, id: String(n) })),
    steps: [],
    tags: [],
  };
}

const shortbread = recipe("Shortbread", 12, [
  { item: "plain flour", amount: { quantity: 180, unit: "g" } },
  { item: "butter", amount: { quantity: 125, unit: "g" } },
]);
const cookies = recipe("Cookies", 16, [
  { item: "Plain flour ", amount: { quantity: 150, unit: "g" } },
  { item: "eggs", amount: { quantity: 1, unit: "count" } },
  { item: "salt", amount: { quantity: 3, unit: "g" } },
]);
const caramel = recipe("Caramel", 1, [
  { item: "plain  flour", amount: { quantity: 800, unit: "g" } },
  { item: "salt", amount: null, note: "a pinch" },
]);

describe("buildShoppingList", () => {
  it("merges the same ingredient across recipes into one line", () => {
    const list = buildShoppingList([
      { recipe: shortbread, targetQuantity: 12 },
      { recipe: cookies, targetQuantity: 16 },
      { recipe: caramel, targetQuantity: 1 },
    ]);
    const flour = list.filter((l) => l.key === "plain flour");
    expect(flour).toHaveLength(1);
    expect(flour[0].totals).toEqual([{ unit: "g", quantity: 1130 }]);
    expect(flour[0].recipes).toEqual(["Shortbread", "Cookies", "Caramel"]);
  });

  it("scales before adding up", () => {
    const list = buildShoppingList([
      { recipe: shortbread, targetQuantity: 24 }, // double
      { recipe: cookies, targetQuantity: 32 }, // double
    ]);
    expect(list.find((l) => l.key === "plain flour")?.totals).toEqual([{ unit: "g", quantity: 660 }]);
    expect(list.find((l) => l.key === "eggs")?.totals).toEqual([{ unit: "count", quantity: 2 }]);
  });

  it("keeps quantity-less needs alongside measured ones", () => {
    const list = buildShoppingList([
      { recipe: cookies, targetQuantity: 16 },
      { recipe: caramel, targetQuantity: 1 },
    ]);
    const salt = list.find((l) => l.key === "salt");
    expect(salt?.totals).toEqual([{ unit: "g", quantity: 3 }]);
    expect(salt?.alsoUnmeasured).toBe(true);
  });

  it("adds teaspoons and tablespoons of the same thing together", () => {
    const a = recipe("A", 1, [{ item: "ground ginger", amount: { quantity: 1, unit: "tbsp" } }]);
    const b = recipe("B", 1, [{ item: "ground ginger", amount: { quantity: 1.5, unit: "tsp" } }]);
    const list = buildShoppingList([
      { recipe: a, targetQuantity: 1 },
      { recipe: b, targetQuantity: 1 },
    ]);
    expect(list[0].totals).toEqual([{ unit: "tsp", quantity: 4.5 }]);
  });

  it("rolls every kind of plain butter up into salted butter", () => {
    const a = recipe("A", 1, [
      { item: "unsalted butter", amount: { quantity: 125, unit: "g" } },
      { item: "Butter", amount: { quantity: 100, unit: "g" } },
    ]);
    const b = recipe("B", 1, [
      { item: "salted butter", amount: { quantity: 250, unit: "g" } },
      { item: "peanut butter", amount: { quantity: 50, unit: "g" } },
    ]);
    const list = buildShoppingList([
      { recipe: a, targetQuantity: 1 },
      { recipe: b, targetQuantity: 1 },
    ]);
    expect(list.map((l) => [l.item, l.totals[0].quantity])).toEqual([
      ["peanut butter", 50],
      ["salted butter", 475],
    ]);
  });

  it("puts each line in a shopping section", () => {
    const list = buildShoppingList([{ recipe: cookies, targetQuantity: 16 }]);
    expect(list.map((l) => [l.item, l.category.id])).toEqual([
      ["eggs", "dairy"],
      ["Plain flour", "flour"],
      ["salt", "spices"],
    ]);
  });

  it("rolls up sugars, chocolate and eggs the way Jesse buys them", () => {
    const a = recipe("A", 1, [
      { item: "sugar", amount: { quantity: 200, unit: "g" } },
      { item: "light brown sugar", amount: { quantity: 50, unit: "g" } },
      { item: "milk chocolate", amount: { quantity: 300, unit: "g" } },
      { item: "egg", amount: { quantity: 1, unit: "count" } },
    ]);
    const b = recipe("B", 1, [
      { item: "granulated sugar", amount: { quantity: 100, unit: "g" } },
      { item: "brown sugar", amount: { quantity: 150, unit: "g" } },
      { item: "dark chocolate", amount: { quantity: 100, unit: "g" } },
      { item: "chocolate chips", amount: { quantity: 170, unit: "g" } },
      { item: "large egg", amount: { quantity: 2, unit: "count" } },
      // These stay separate
      { item: "white chocolate", amount: { quantity: 400, unit: "g" } },
      { item: "caster sugar", amount: { quantity: 55, unit: "g" } },
      { item: "icing sugar", amount: { quantity: 50, unit: "g" } },
    ]);
    const list = buildShoppingList([
      { recipe: a, targetQuantity: 1 },
      { recipe: b, targetQuantity: 1 },
    ]);
    expect(Object.fromEntries(list.map((l) => [l.item, l.totals[0].quantity]))).toEqual({
      "brown sugar": 200,
      "caster sugar": 55,
      "chocolate chips": 570,
      eggs: 3,
      "granulated sugar": 300,
      "icing sugar": 50,
      "white chocolate": 400,
    });
  });

  it("sorts lines alphabetically", () => {
    const list = buildShoppingList([{ recipe: cookies, targetQuantity: 16 }]);
    expect(list.map((l) => l.item)).toEqual(["eggs", "Plain flour", "salt"]);
  });
});
