import type { Ingredient } from "../../domain/types";
import { formatAmount } from "../../domain/units";

/** "250 g plain flour", "2 eggs", "butter, softened", "salt (a pinch)" */
export function formatIngredient(ingredient: Ingredient): string {
  const { amount, item, note } = ingredient;
  if (!amount) return note ? `${item} (${note})` : item;
  // "2 large egg" reads oddly once a recipe is scaled up, so eggs get their s.
  const name = amount.unit === "count" && amount.quantity > 1 && /\begg$/i.test(item) ? `${item}s` : item;
  const line = `${formatAmount(amount)} ${name}`;
  return note ? `${line}, ${note}` : line;
}

/** 95 → "1 h 35 min" */
export function formatDuration(mins: number): string {
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
