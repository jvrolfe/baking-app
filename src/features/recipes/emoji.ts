import type { Recipe } from "../../domain/types";

// A cute emoji for each recipe, picked from its name and tags. First match wins.
const RULES: [RegExp, string][] = [
  [/ginger/, "🫚"],
  [/star/, "⭐"],
  [/fudge/, "🍬"],
  [/caramel/, "🍯"],
  [/shortbread/, "🧈"],
  [/viennese|selection/, "🎁"],
  [/cornflake|cup/, "🧁"],
  [/bread|loaf/, "🍞"],
  [/cake/, "🍰"],
  [/pie|tart/, "🥧"],
  [/cookie|biscuit/, "🍪"],
  [/christmas/, "🎄"],
];

export function recipeEmoji(recipe: Pick<Recipe, "name" | "tags">): string {
  const text = `${recipe.name} ${recipe.tags.join(" ")}`.toLowerCase();
  return RULES.find(([pattern]) => pattern.test(text))?.[1] ?? "🧁";
}
