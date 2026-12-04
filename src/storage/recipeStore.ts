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
// 3: starter recipes refreshed (semi-sweet chocolate in the brown butter cookies).
// 4: starter recipes refreshed (clearer equipment wording for the kit list).
// 5: chewy caramels added to the starter recipes.
// 6: starter recipes get their evening-before (make-ahead) steps.
// Refreshing starters only swaps in their latest versions, so any later bump can reuse it.
const DB_VERSION = 6;

let dbPromise: Promise<IDBPDatabase<BakingDB>> | null = null;

// Opens the database once and reuses the connection after that.
function db() {
  dbPromise ??= openDB<BakingDB>(DB_NAME, DB_VERSION, {
    // Runs once per browser when the database is created or DB_VERSION goes up.
    // `oldVersion` is what this browser had before (0 = brand new).
    async upgrade(database, oldVersion, _newVersion, transaction) {
      if (oldVersion < 1) database.createObjectStore("recipes", { keyPath: "id" });
      if (oldVersion >= 1 && oldVersion < 2) await upgradeToSpoons(transaction);
      if (oldVersion >= 1 && oldVersion < 6) await refreshStarters(transaction);
    },
  });
  return dbPromise;
}

type UpgradeTransaction = IDBPTransaction<BakingDB, "recipes"[], "versionchange">;

/** Version 2: recipes saved earlier stored tsp/tbsp as ml. Turn those back into spoons. */
async function upgradeToSpoons(transaction: UpgradeTransaction) {
  const store = transaction.objectStore("recipes");
  for (const recipe of await store.getAll()) {
    await store.put({
      ...recipe,
      ingredients: recipe.ingredients.map((i) => (i.amount ? { ...i, amount: mlToSpoons(i.amount) } : i)),
    });
  }
}

/**
 * If this browser has loaded the starter recipes, bring them all up to date: latest
 * versions of the ones it has, plus any added since. Browsers that never loaded them are
 * left alone (that's what the Load button is for).
 */
async function refreshStarters(transaction: UpgradeTransaction) {
  const store = transaction.objectStore("recipes");
  const hasStarters = (await store.getAllKeys()).some((id) => id.startsWith("starter-"));
  if (!hasStarters) return;
  for (const starter of STARTER_RECIPES) await store.put(starter);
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

/** Make this device's recipes exactly `recipes`: everything else is removed. All or nothing. */
export async function replaceAllRecipes(recipes: Recipe[]): Promise<void> {
  const transaction = (await db()).transaction("recipes", "readwrite");
  await transaction.store.clear();
  for (const recipe of recipes) await transaction.store.put(recipe);
  await transaction.done; // if anything failed, none of it is kept
}

export async function deleteRecipe(id: string): Promise<void> {
  await (await db()).delete("recipes", id);
}
