import { useCallback, useEffect, useState } from "react";
import type { Recipe } from "../../domain/types";
import { listRecipes } from "../../storage/recipeStore";

/** Loads all recipes. `recipes` is null while loading. `reload` fetches them again. */
export function useRecipes() {
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  // useCallback keeps the same function between renders, so the effect below runs once.
  const reload = useCallback(() => {
    listRecipes().then(setRecipes);
  }, []);
  useEffect(reload, [reload]);
  return { recipes, reload };
}
