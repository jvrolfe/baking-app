// Checks that a browser holding version-1 data (spoons saved as ml) gets upgraded.
// Each test file gets its own fresh fake IndexedDB, so this doesn't clash with recipeStore.test.ts.
import "fake-indexeddb/auto";
import { openDB } from "idb";
import { describe, expect, it } from "vitest";
import type { Recipe } from "../domain/types";

const oldRecipe: Recipe = {
  id: "my-own",
  name: "My scones",
  yield: { quantity: 8, label: "scones" },
  ingredients: [
    { id: "1", item: "salt", amount: { quantity: 2.5, unit: "ml" } },
    { id: "2", item: "milk", amount: { quantity: 150, unit: "ml" } },
    { id: "3", item: "baking powder", amount: { quantity: 15, unit: "ml" } },
  ],
  steps: [],
  tags: [],
};

describe("upgrading saved recipes", () => {
  it("turns old ml spoon amounts into tsp/tbsp and refreshes starter recipes", async () => {
    // Set up a version-1 database, the way the app used to create it.
    const v1 = await openDB("baking-app", 1, {
      upgrade(database) {
        database.createObjectStore("recipes", { keyPath: "id" });
      },
    });
    await v1.put("recipes", oldRecipe);
    await v1.put("recipes", { ...oldRecipe, id: "starter-shortbread", name: "Old shortbread" });
    v1.close();

    // Importing the store now opens version 2, which runs the upgrade.
    const { getRecipe } = await import("./recipeStore");

    const mine = await getRecipe("my-own");
    expect(mine?.ingredients.map((i) => i.amount)).toEqual([
      { quantity: 0.5, unit: "tsp" },
      { quantity: 150, unit: "ml" }, // real ml stays ml
      { quantity: 1, unit: "tbsp" },
    ]);

    const starter = await getRecipe("starter-shortbread");
    expect(starter?.name).toBe("Shortbread");
    // Starters added since are filled in too
    expect((await getRecipe("starter-chewy-caramels"))?.name).toBe("Chewy caramels");
  });
});
