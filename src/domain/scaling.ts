// Scaling a recipe to a different yield (e.g. 36 cookies instead of 24): ingredients
// with practical rounding, and step times that grow realistically (not linearly).

import type { Amount, Ingredient, Recipe, Step, TimeScaling } from "./types";

/** Round `value` to the nearest multiple of `step`: roundToStep(7.3, 2.5) = 7.5 */
function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Round a scaled amount to something practical:
 * - counts (eggs, vanilla pods): nearest half, never below half if there was any
 * - tsp: nearest ¼ tsp; tbsp: nearest ½ tbsp (never below that)
 * - ml: 1.25 ml steps when tiny, half-teaspoons (2.5 ml) up to a tablespoon-ish, then 5 ml
 * - g: half grams when tiny (yeast, salt), whole grams under 100 g, then nearest 5 g
 */
export function roundAmount(amount: Amount): Amount {
  const { quantity, unit } = amount;
  let rounded: number;
  if (unit === "count") {
    rounded = Math.max(0.5, roundToStep(quantity, 0.5));
  } else if (unit === "tsp") {
    rounded = Math.max(0.25, roundToStep(quantity, 0.25));
  } else if (unit === "tbsp") {
    rounded = Math.max(0.5, roundToStep(quantity, 0.5));
  } else if (unit === "ml") {
    if (quantity < 5) rounded = Math.max(1.25, roundToStep(quantity, 1.25));
    else if (quantity < 30) rounded = roundToStep(quantity, 2.5);
    else rounded = roundToStep(quantity, 5);
  } else {
    if (quantity < 10) rounded = Math.max(0.5, roundToStep(quantity, 0.5));
    else if (quantity < 100) rounded = Math.round(quantity);
    else rounded = roundToStep(quantity, 5);
  }
  // Tidy floating-point noise such as 3.7500000001
  return { quantity: Math.round(rounded * 100) / 100, unit };
}

/** How much bigger (or smaller) the new batch is: 36 cookies from a 24-cookie recipe = 1.5 */
export function scaleFactor(recipe: Recipe, targetQuantity: number): number {
  return targetQuantity / recipe.yield.quantity;
}

export function scaleIngredient(ingredient: Ingredient, factor: number): Ingredient {
  if (!ingredient.amount || factor === 1) return ingredient; // a pinch stays a pinch
  return {
    ...ingredient,
    amount: roundAmount({ ...ingredient.amount, quantity: ingredient.amount.quantity * factor }),
  };
}

/** The recipe's ingredients for a different yield. */
export function scaleIngredients(recipe: Recipe, targetQuantity: number): Ingredient[] {
  const factor = scaleFactor(recipe, targetQuantity);
  return recipe.ingredients.map((i) => scaleIngredient(i, factor));
}

/**
 * Step times grow more slowly than the batch: time × factor^exponent.
 * With these exponents, doubling a batch makes a step take:
 *   fixed  ×1.00   (2^0)
 *   little ×1.23   (2^0.3), e.g. 10 min of mixing → 12 min
 *   lot    ×1.62   (2^0.7), e.g. 10 min of scooping → 16 min
 * Halving works the same way in reverse.
 */
export const TIME_SCALING_EXPONENT: Record<TimeScaling, number> = {
  fixed: 0,
  little: 0.3,
  lot: 0.7,
};

/** A step's duration for a batch `factor` times the recipe's size, in whole minutes. */
export function scaleDuration(mins: number, factor: number, timeScaling: TimeScaling = "little"): number {
  if (mins === 0) return 0;
  const scaled = mins * factor ** TIME_SCALING_EXPONENT[timeScaling];
  return Math.max(1, Math.round(scaled)); // never shrink a real step to 0 minutes
}

/** The recipe's steps with durations adjusted for a different yield. */
export function scaleSteps(recipe: Recipe, targetQuantity: number): Step[] {
  const factor = scaleFactor(recipe, targetQuantity);
  if (factor === 1) return recipe.steps;
  return recipe.steps.map((s) => ({ ...s, durationMins: scaleDuration(s.durationMins, factor, s.timeScaling) }));
}
