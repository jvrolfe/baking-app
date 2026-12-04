import { describe, expect, it } from "vitest";
import { categoryOf } from "./categories";
import { STARTER_RECIPES } from "../data/starterRecipes";

describe("categoryOf", () => {
  it.each([
    ["salted butter", "dairy"],
    ["double cream", "dairy"],
    ["large egg", "dairy"],
    ["condensed milk", "dairy"],
    ["milk chocolate", "chocolate"],
    ["cocoa powder", "chocolate"],
    ["Biscoff spread", "chocolate"],
    ["peanut butter", "chocolate"],
    ["plain flour", "flour"],
    ["bicarbonate of soda", "flour"],
    ["icing sugar", "sugar"],
    ["black treacle", "sugar"],
    ["vanilla bean paste", "spices"],
    ["flaky sea salt", "spices"],
    ["ground ginger", "spices"],
    ["Biscoff biscuits", "cereals"],
    ["cornflakes", "cereals"],
    ["vegetable oil", "oils"],
    ["wax paper", "wrapping"],
    ["cupcake cases", "wrapping"],
    ["sprinkles", "other"],
  ])("puts %s in %s", (item, expected) => {
    expect(categoryOf(item).id).toBe(expected);
  });

  it("finds a proper section for every ingredient in the starter recipes", () => {
    const uncategorised = STARTER_RECIPES.flatMap((r) => r.ingredients)
      .map((i) => i.item)
      .filter((item) => categoryOf(item).id === "other");
    expect(uncategorised).toEqual([]);
  });
});
