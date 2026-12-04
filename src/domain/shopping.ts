// Building one combined shopping list from several recipes at chosen quantities.

import type { BakeChoice, Unit } from "./types";
import { categoryOf, type Category } from "./categories";
import { scaleIngredients } from "./scaling";

export type ShoppingLine = {
  /** Normalised item name, used as a stable key (e.g. for remembering ticks) */
  key: string;
  /** Display name, as first written */
  item: string;
  /** Total per unit. Usually one entry; two if a recipe used g and another ml for the same thing. */
  totals: { unit: Unit; quantity: number }[];
  /** True if some recipe needs it without a quantity ("a pinch of salt") */
  alsoUnmeasured: boolean;
  /** Which recipes need it */
  recipes: string[];
  /** Supermarket-style section, e.g. Dairy & eggs */
  category: Category;
};

/**
 * Jesse's standing swaps: things written differently in recipes that you always buy as
 * one product. Checked against the tidied-up item name. Add more here as they come up.
 */
const ALWAYS_BUY_AS: [RegExp, string][] = [
  // Any plain butter (not peanut butter, brown butter etc.) is bought as salted butter.
  [/^(?:(?:unsalted|salted|soft|softened|cold|cubed)\s+)*butter$/, "salted butter"],
  // Plain white sugar of any name (caster and icing sugar are different, so not these).
  [/^(?:(?:granulated|white|cane)\s+)*sugar$/, "granulated sugar"],
  // Light, dark and soft brown sugar are all the same to Jesse.
  [/^(?:(?:light|dark|soft)\s+)*brown sugar$/, "brown sugar"],
  // Jesse only uses chocolate chips. White chocolate isn't included: it's a different thing.
  [/^(?:(?:milk|dark|extra dark|semi-sweet|semisweet|plain)\s+)?chocolate(?:\s+chips)?$/, "chocolate chips"],
  [/^(?:(?:large|medium|small|free-range)\s+)?eggs?$/, "eggs"],
];

/** "  Plain  Flour " → "plain flour" */
const tidyName = (item: string) => item.toLowerCase().replace(/\s+/g, " ").trim();

/** The swap for an item, if it has one: "Unsalted Butter" → "salted butter". */
function swapFor(item: string): string | undefined {
  const tidy = tidyName(item);
  return ALWAYS_BUY_AS.find(([pattern]) => pattern.test(tidy))?.[1];
}

/** The key the list merges on, so the same thing written slightly differently ends up on one line. */
export function itemKey(item: string): string {
  return swapFor(item) ?? tidyName(item);
}

export function buildShoppingList(choices: BakeChoice[]): ShoppingLine[] {
  // A Map keeps insertion order and lets us look lines up by key as we go.
  const lines = new Map<string, ShoppingLine>();

  for (const { recipe, targetQuantity } of choices) {
    for (const ingredient of scaleIngredients(recipe, targetQuantity)) {
      const key = itemKey(ingredient.item);
      let line = lines.get(key);
      if (!line) {
        // Swapped items show the swap ("salted butter"); others show the name as first written.
        const item = swapFor(ingredient.item) ?? ingredient.item.trim();
        line = { key, item, totals: [], alsoUnmeasured: false, recipes: [], category: categoryOf(item) };
        lines.set(key, line);
      }
      if (!line.recipes.includes(recipe.name)) line.recipes.push(recipe.name);

      if (!ingredient.amount) {
        line.alsoUnmeasured = true;
        continue;
      }
      const { unit, quantity } = ingredient.amount;
      const total = line.totals.find((t) => t.unit === unit);
      if (total) total.quantity = Math.round((total.quantity + quantity) * 100) / 100;
      else line.totals.push({ unit, quantity });
    }
  }

  // tsp and tbsp of the same thing: add them up as teaspoons (1 tbsp = 3 tsp).
  for (const line of lines.values()) {
    const tsp = line.totals.find((t) => t.unit === "tsp");
    const tbsp = line.totals.find((t) => t.unit === "tbsp");
    if (tsp && tbsp) {
      tsp.quantity = Math.round((tsp.quantity + tbsp.quantity * 3) * 100) / 100;
      line.totals = line.totals.filter((t) => t !== tbsp);
    }
  }

  return [...lines.values()].sort((a, b) => a.item.localeCompare(b.item, "en-GB"));
}
