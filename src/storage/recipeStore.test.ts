// Tests run in Node, which has no IndexedDB. This import adds an in-memory fake of it.
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import type { Recipe } from "../domain/types";
import { deleteRecipe, getRecipe, listRecipes, saveRecipe } from "./recipeStore";

function recipe(id: string, name: string): Recipe {
  return {
    id,
    name,
    yield: { quantity: 1, label: "loaf" },
    ingredients: [{ id: "i1", item: "plain flour", amount: { quantity: 500, unit: "g" } }],
    steps: [],
    tags: [],
  };
}

describe("recipeStore", () => {
  it("saves, lists (sorted by name), updates and deletes recipes", async () => {
    await saveRecipe(recipe("b", "Shortbread"));
    await saveRecipe(recipe("a", "Banana bread"));
    expect((await listRecipes()).map((r) => r.name)).toEqual(["Banana bread", "Shortbread"]);

    await saveRecipe({ ...recipe("b", "Millionaire's shortbread") });
    expect((await getRecipe("b"))?.name).toBe("Millionaire's shortbread");

    await deleteRecipe("a");
    expect(await getRecipe("a")).toBeUndefined();
    expect(await listRecipes()).toHaveLength(1);
  });
});
