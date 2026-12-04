import { describe, expect, it } from "vitest";
import { roundAmount, scaleFactor, scaleIngredients } from "./scaling";
import type { Recipe } from "./types";

const cookies: Recipe = {
  id: "c",
  name: "Cookies",
  yield: { quantity: 24, label: "cookies" },
  ingredients: [
    { id: "1", item: "plain flour", amount: { quantity: 250, unit: "g" } },
    { id: "2", item: "eggs", amount: { quantity: 1, unit: "count" } },
    { id: "3", item: "vanilla extract", amount: { quantity: 5, unit: "ml" } },
    { id: "4", item: "salt", amount: null, note: "a pinch" },
  ],
  steps: [],
  tags: [],
};

describe("scaleIngredients", () => {
  it("scales 24 cookies up to 36", () => {
    expect(scaleFactor(cookies, 36)).toBe(1.5);
    const scaled = scaleIngredients(cookies, 36);
    expect(scaled.map((i) => i.amount)).toEqual([
      { quantity: 375, unit: "g" },
      { quantity: 1.5, unit: "count" },
      { quantity: 7.5, unit: "ml" },
      null, // a pinch stays a pinch
    ]);
  });

  it("leaves the original recipe untouched", () => {
    scaleIngredients(cookies, 48);
    expect(cookies.ingredients[0].amount?.quantity).toBe(250);
  });
});

describe("roundAmount", () => {
  it("rounds eggs to whole or half eggs, never to zero", () => {
    expect(roundAmount({ quantity: 1.3, unit: "count" }).quantity).toBe(1.5);
    expect(roundAmount({ quantity: 2.2, unit: "count" }).quantity).toBe(2);
    expect(roundAmount({ quantity: 0.1, unit: "count" }).quantity).toBe(0.5);
  });

  it("rounds small liquids to practical spoon measures", () => {
    expect(roundAmount({ quantity: 1.7, unit: "ml" }).quantity).toBe(1.25);
    expect(roundAmount({ quantity: 0.2, unit: "ml" }).quantity).toBe(1.25);
    expect(roundAmount({ quantity: 3.3, unit: "ml" }).quantity).toBe(3.75);
    expect(roundAmount({ quantity: 6.6, unit: "ml" }).quantity).toBe(7.5);
    expect(roundAmount({ quantity: 212, unit: "ml" }).quantity).toBe(210);
  });

  it("rounds grams by size", () => {
    expect(roundAmount({ quantity: 3.2, unit: "g" }).quantity).toBe(3);
    expect(roundAmount({ quantity: 42.6, unit: "g" }).quantity).toBe(43);
    expect(roundAmount({ quantity: 333.3, unit: "g" }).quantity).toBe(335);
  });
});
