import { describe, expect, it } from "vitest";
import { STARTER_RECIPES } from "../data/starterRecipes";
import { amountsByStep, scaleAmountsInText } from "./stepIngredients";
import type { Recipe } from "./types";

const starter = (slug: string) => STARTER_RECIPES.find((r) => r.id === `starter-${slug}`)!;

/** Step number → "amount item" for each ingredient shown there (only steps with some). */
function chips(recipe: Recipe, makes = recipe.yield.quantity) {
  const byStep = amountsByStep(recipe, makes);
  const out: Record<number, string[]> = {};
  recipe.steps.forEach((step, n) => {
    const uses = byStep.get(step.id)!.uses;
    if (uses.length) out[n + 1] = uses.map((i) => (i.amount ? `${i.amount.quantity} ${i.amount.unit} ${i.item}` : i.item));
  });
  return out;
}

describe("amountsByStep", () => {
  it("shows each ingredient at the first step that uses it", () => {
    expect(chips(starter("shortbread"))).toEqual({
      2: ["125 g salted butter", "55 g caster sugar"],
      3: ["180 g plain flour"],
    });
  });

  it("scales the amounts with the batch", () => {
    expect(chips(starter("shortbread"), 24)[3]).toEqual(["360 g plain flour"]);
  });

  it("handles plurals, nicknames and group words", () => {
    const crinkle = chips(starter("crinkle-cookies"));
    // "the sugars": both, but not the icing sugar that's kept for rolling…
    expect(crinkle[1]).toEqual(expect.arrayContaining(["150 g granulated sugar", "50 g light brown sugar", "2 count eggs"]));
    expect(crinkle[1]).not.toContain("50 g icing sugar");
    // …which turns up where the rolling sugars are put out
    expect(crinkle[4]).toEqual(["50 g icing sugar"]);
    expect(crinkle[2]).toContain("45 g cocoa powder"); // "cocoa"

    const brownButter = chips(starter("brown-butter-cookies"));
    expect(brownButter[7]).toEqual(["150 g plain flour", "0.25 tsp baking powder", "0.25 tsp bicarbonate of soda", "3 g salt"]);
    expect(brownButter[11]).toEqual(["flaky sea salt"]); // "flaky salt", not the plain salt
  });

  it("leaves out ingredients the step already gives an amount for", () => {
    // "pour in 120 g cream": the step says it, so no chip for the cream
    expect(Object.values(chips(starter("cornflake-cups"))).flat()).not.toContain("170 g double cream");
  });

  it("doesn't mistake kitchen kit or verbs for ingredients", () => {
    const caramels = chips(starter("chewy-caramels"));
    expect(caramels[1]).toBeUndefined(); // "baking paper", "lightly butter it"
    expect(caramels[3]).toEqual(["113 g salted butter"]);
    expect(caramels[8]).toEqual(["wax paper"]);
  });

  it("scales amounts written into the step text", () => {
    const recipe = starter("brown-butter-cookies");
    const step3 = amountsByStep(recipe, 32).get(recipe.steps[2].id)!;
    expect(step3.instruction).toBe("Weigh 220 g of the brown butter into a bowl and leave to cool");
  });
});

describe("scaleAmountsInText", () => {
  it("scales weights, volumes and spoons but not sizes, temperatures or ball weights", () => {
    expect(scaleAmountsInText("add ½ tsp vanilla and 240 g flour", 2)).toBe("add 1 tsp vanilla and 480 g flour");
    expect(scaleAmountsInText("Scoop 45 g balls into a 20 cm tin at 180 °C", 2)).toBe("Scoop 45 g balls into a 20 cm tin at 180 °C");
    expect(scaleAmountsInText("600 g sugar", 2)).toBe("1.2 kg sugar");
    expect(scaleAmountsInText("unchanged 110 g", 1)).toBe("unchanged 110 g");
  });
});
