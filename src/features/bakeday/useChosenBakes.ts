import type { BakeChoice } from "../../domain/shopping";
import { useRecipes } from "../recipes/useRecipes";
import { useBakeDay } from "./bakeDayStore";

/**
 * The bake day's choices joined to the actual recipes.
 * Choices whose recipe has since been deleted are quietly skipped.
 */
export function useChosenBakes() {
  const { recipes } = useRecipes();
  const [bakeDay, update] = useBakeDay();
  const bakes: BakeChoice[] | null =
    recipes === null
      ? null
      : bakeDay.choices.flatMap((c) => {
          const recipe = recipes.find((r) => r.id === c.recipeId);
          return recipe ? [{ recipe, targetQuantity: c.quantity }] : [];
        });
  return { bakes, bakeDay, update };
}
