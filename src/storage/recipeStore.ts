// Saves recipes in the browser's IndexedDB, so they survive a refresh and work offline.
// `idb` is a thin wrapper that lets us use async/await instead of IndexedDB's callback API.

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Recipe } from "../domain/types";

// Describes the database's shape so TypeScript knows what goes in and comes out.
interface BakingDB extends DBSchema {
  recipes: { key: string; value: Recipe };
}

const DB_NAME = "baking-app";
const DB_VERSION = 1; // bump this (and handle it in `upgrade`) when the stored shape changes

let dbPromise: Promise<IDBPDatabase<BakingDB>> | null = null;

// Opens the database once and reuses the connection after that.
function db() {
  dbPromise ??= openDB<BakingDB>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      // Runs only when the database is first created (or DB_VERSION goes up).
      database.createObjectStore("recipes", { keyPath: "id" });
    },
  });
  return dbPromise;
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
