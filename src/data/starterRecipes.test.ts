import { describe, expect, it } from "vitest";
import { planBakes } from "../domain/scheduler";
import { buildShoppingList } from "../domain/shopping";
import { STARTER_RECIPES } from "./starterRecipes";

describe("starter recipes", () => {
  it("only link steps to earlier steps in the same recipe", () => {
    for (const recipe of STARTER_RECIPES) {
      recipe.steps.forEach((step, index) => {
        const earlier = recipe.steps.slice(0, index).map((s) => s.id);
        for (const dep of step.after) expect(earlier, `${recipe.name}: ${step.instruction}`).toContain(dep);
      });
    }
  });

  it("can all be planned and shopped for together", () => {
    const asIs = STARTER_RECIPES.map((recipe) => ({ recipe, targetQuantity: recipe.yield.quantity }));
    const schedule = planBakes(asIs, { preheatMins: 15 });
    const stepCount = STARTER_RECIPES.reduce((n, r) => n + r.steps.length, 0);
    expect(schedule.items.filter((i) => !i.isPreheat)).toHaveLength(stepCount);

    const list = buildShoppingList(asIs);
    expect(list.filter((l) => l.key === "plain flour")).toHaveLength(1);
  });
});
