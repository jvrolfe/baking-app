// Saves recipes in the browser's IndexedDB, so they survive a refresh and work offline.
// `idb` is a thin wrapper that lets us use async/await instead of IndexedDB's callback API.

import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from "idb";
import { STARTER_RECIPES } from "../data/starterRecipes";
import type { Recipe } from "../domain/types";
import { mlToSpoons } from "../domain/units";

// Describes the database's shape so TypeScript knows what goes in and comes out.
interface BakingDB extends DBSchema {
  recipes: { key: string; value: Recipe };
}

const DB_NAME = "baking-app";
// Bump this (and add a step in `upgrade`) when stored recipes need changing.
// 1: first version. 2: spoons kept as tsp/tbsp instead of ml (4 Dec 2026).
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<BakingDB>> | null = null;

// Opens the database once and reuses the connection after that.
function db() {
  dbPromise ??= openDB<BakingDB>(DB_NAME, DB_VERSION, {
    // Runs once per browser when the database is created or DB_VERSION goes up.
    // `oldVersion` is what this browser had before (0 = brand new).
    async upgrade(database, oldVersion, _newVersion, transaction) {
      if (oldVersion < 1) database.createObjectStore("recipes", { keyPath: "id" });
      if (oldVersion >= 1 && oldVersion < 2) await upgradeToSpoons(transaction);
    },
  });
  return dbPromise;
}

/**
 * Version 2: recipes saved earlier stored tsp/tbsp as ml. Turn those back into spoons.
 * The built-in starter recipes are simply swapped for their latest versions.
 */
async function upgradeToSpoons(transaction: IDBPTransaction<BakingDB, "recipes"[], "versionchange">) {
  const store = transaction.objectStore("recipes");
  const starters = new Map(STARTER_RECIPES.map((r) => [r.id, r]));
  for (const recipe of await store.getAll()) {
    const updated = starters.get(recipe.id) ?? {
      ...recipe,
      ingredients: recipe.ingredients.map((i) => (i.amount ? { ...i, amount: mlToSpoons(i.amount) } : i)),
    };
    await store.put(updated);
  }
}

/** All recipes, sorted by name. */
export async function listRecipes(): Promise<Recipe[]> {
  const recipes = await (await db()).getAll("recipes");
  return recipes.sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

export async function getRecipe(id: string): Promise<Recipe | undefined> {
  return (await db()).get("recipes", id);
}

/** Adds a new recipe, or replaces the existing one with the same id. */
export async function saveRecipe(recipe: Recipe): Promise<void> {
  await (await db()).put("recipes", recipe);
}

export async function deleteRecipe(id: string): Promise<void> {
  await (await db()).delete("recipes", id);
}
