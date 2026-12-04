import type { BakeDayBake } from "../../domain/makeAhead";
import { useRecipes } from "../recipes/useRecipes";
import { useBakeDay } from "./bakeDayStore";

/**
 * The bake day's choices joined to the actual recipes.
 * Choices whose recipe has since been deleted are quietly skipped.
 */
export function useChosenBakes() {
  const { recipes } = useRecipes();
  const [bakeDay, update] = useBakeDay();
  const bakes: BakeDayBake[] | null =
    recipes === null
      ? null
      : bakeDay.choices.flatMap((c) => {
          const recipe = recipes.find((r) => r.id === c.recipeId);
          // Only start early if the recipe (still) has a make-ahead step.
          return recipe ? [{ recipe, targetQuantity: c.quantity, evening: !!c.evening && !!recipe.makeAhead }] : [];
        });
  return { bakes, bakeDay, update };
}
