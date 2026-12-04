import { describe, expect, it } from "vitest";
import {
  draftToRecipe,
  emptyDraft,
  emptyIngredient,
  emptyStep,
  recipeToDraft,
  removeStep,
  type RecipeDraft,
} from "./recipeDraft";

function cookieDraft(): RecipeDraft {
  const mix = { ...emptyStep(), instruction: "Mix", durationMins: "10" };
  const chill = { ...emptyStep(mix), instruction: "Chill", durationMins: "30", kind: "passive" as const };
  const bake = {
    ...emptyStep(chill),
    instruction: "Bake",
    durationMins: "12",
    kind: "passive" as const,
    usesOven: true,
    ovenTemp: "350",
    ovenTempUnit: "F" as const,
  };
  return {
    ...emptyDraft(),
    name: " Choc chip cookies ",
    yieldQuantity: "24",
    yieldLabel: "cookies",
    ingredients: [
      { ...emptyIngredient(), quantity: "1/2", unit: "lb", item: "butter", note: "softened" },
      { ...emptyIngredient(), quantity: "2", unit: "count", item: "eggs" },
      { ...emptyIngredient(), item: "salt", note: "a pinch" },
      emptyIngredient(), // blank row, should be ignored
    ],
    steps: [mix, chill, bake],
    tags: "Biscuits, quick, ",
  };
}

describe("draftToRecipe", () => {
  it("converts a valid draft into a metric recipe", () => {
    const result = draftToRecipe(cookieDraft());
    if (!result.ok) throw new Error(result.errors.join("; "));
    const { recipe } = result;

    expect(recipe.name).toBe("Choc chip cookies");
    expect(recipe.yield).toEqual({ quantity: 24, label: "cookies" });
    expect(recipe.tags).toEqual(["biscuits", "quick"]);
    expect(recipe.ingredients.map((i) => [i.item, i.amount, i.note])).toEqual([
      ["butter", { quantity: 226.8, unit: "g" }, "softened"],
      ["eggs", { quantity: 2, unit: "count" }, undefined],
      ["salt", null, "a pinch"],
    ]);
    expect(recipe.steps[2].ovenTempC).toBe(175); // 350 °F
    expect(recipe.steps[0].ovenTempC).toBeUndefined();
    expect(recipe.steps[2].after).toEqual([recipe.steps[1].id]);
  });

  it("keeps the evening-before step", () => {
    const draft = cookieDraft();
    draft.makeAheadUpTo = draft.steps[1].id; // up to the chill
    const result = draftToRecipe(draft);
    if (!result.ok) throw new Error(result.errors.join("; "));
    expect(result.recipe.makeAhead).toEqual({ upToStepId: draft.steps[1].id });
  });

  it("lists every problem at once", () => {
    const draft = cookieDraft();
    draft.name = "";
    draft.ingredients[0].quantity = "lots";
    draft.steps[2].ovenTemp = "";
    const result = draftToRecipe(draft);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toHaveLength(3);
  });

  it("round-trips through recipeToDraft", () => {
    const first = draftToRecipe(cookieDraft());
    if (!first.ok) throw new Error("draft should be valid");
    const again = draftToRecipe(recipeToDraft(first.recipe));
    expect(again).toEqual(first);
  });
});

describe("removeStep", () => {
  it("passes on the removed step's dependencies", () => {
    const [mix, chill, bake] = cookieDraft().steps;
    const remaining = removeStep([mix, chill, bake], chill.id);
    expect(remaining.map((s) => s.instruction)).toEqual(["Mix", "Bake"]);
    expect(remaining[1].after).toEqual([mix.id]);
  });
});
