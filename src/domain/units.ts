// Unit handling: converting whatever a recipe was written in into our stored
// units (g, ml, tsp, tbsp, count), and formatting stored amounts for display.
// Imperial/US units are only ever accepted on entry. They're never stored or shown.

import type { Amount } from "./types";

/** Units you can type into the recipe form that are stored as they are (kg/l become g/ml). */
export const METRIC_ENTRY_UNITS = ["g", "kg", "ml", "l", "tsp", "tbsp", "count"] as const;
/** US/imperial units accepted on entry, converted straight to metric on save. */
export const IMPERIAL_ENTRY_UNITS = ["cup", "oz", "lb", "fl oz", "stick"] as const;

// `typeof X[number]` turns the arrays above into a union type: "g" | "kg" | ...
export type EntryUnit =
  | (typeof METRIC_ENTRY_UNITS)[number]
  | (typeof IMPERIAL_ENTRY_UNITS)[number];

/** A US cup as a volume. Used for liquids, and for anything not in GRAMS_PER_CUP. */
export const ML_PER_CUP = 240;

/**
 * How many grams one US cup of a dry ingredient weighs.
 * Keys are lowercase item names. Add to this as real recipes turn up new ingredients.
 */
export const GRAMS_PER_CUP: Record<string, number> = {
  "plain flour": 125,
  "self-raising flour": 125,
  "strong white flour": 130,
  "bread flour": 130,
  "wholemeal flour": 120,
  "caster sugar": 200,
  "granulated sugar": 200,
  sugar: 200,
  "light brown sugar": 220,
  "dark brown sugar": 220,
  "brown sugar": 220,
  "icing sugar": 120,
  "cocoa powder": 85,
  "rolled oats": 90,
  oats: 90,
  "ground almonds": 100,
  "desiccated coconut": 85,
  "chocolate chips": 170,
  butter: 225,
};

/**
 * Convert a quantity in US cups to a stored metric amount.
 * Dry ingredients become grams (via GRAMS_PER_CUP); everything else becomes ml.
 */
export function cupsToAmount(cups: number, item: string): Amount {
  const gramsPerCup = gramsPerCupFor(item);
  return gramsPerCup !== undefined
    ? { quantity: cups * gramsPerCup, unit: "g" }
    : { quantity: cups * ML_PER_CUP, unit: "ml" };
}

// Table keys, longest first, so "icing sugar" is tried before plain "sugar".
const DRY_KEYS_LONGEST_FIRST = Object.keys(GRAMS_PER_CUP).sort((a, b) => b.length - a.length);

/**
 * Find the grams-per-cup for an item name, forgivingly: "Plain Flour, sifted" and
 * "self raising flour" both match. Returns undefined for things not in the table (liquids).
 */
function gramsPerCupFor(item: string): number | undefined {
  // Lowercase, treat hyphens as spaces, squash repeated spaces.
  const normalise = (s: string) => s.toLowerCase().replace(/-/g, " ").replace(/\s+/g, " ").trim();
  const name = normalise(item);
  const key = DRY_KEYS_LONGEST_FIRST.find((k) => name.includes(normalise(k)));
  return key === undefined ? undefined : GRAMS_PER_CUP[key];
}

/** Round to a fixed number of decimal places, e.g. roundTo(28.349, 1) = 28.3 */
export function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/**
 * Turn a quantity in any entry unit into a stored base amount.
 * `item` is only needed for cups, where flour and milk convert differently.
 */
export function toBaseAmount(quantity: number, unit: EntryUnit, item: string): Amount {
  const amount = ((): Amount => {
    switch (unit) {
      case "g":
        return { quantity, unit: "g" };
      case "kg":
        return { quantity: quantity * 1000, unit: "g" };
      case "ml":
        return { quantity, unit: "ml" };
      case "l":
        return { quantity: quantity * 1000, unit: "ml" };
      case "tsp":
        return { quantity, unit: "tsp" }; // spoons are kept as written
      case "tbsp":
        return { quantity, unit: "tbsp" };
      case "count":
        return { quantity, unit: "count" };
      case "oz":
        return { quantity: quantity * 28.35, unit: "g" };
      case "lb":
        return { quantity: quantity * 453.6, unit: "g" };
      case "fl oz":
        return { quantity: quantity * 29.57, unit: "ml" }; // US fluid ounce
      case "stick":
        return { quantity: quantity * 113, unit: "g" }; // a US stick of butter
      case "cup":
        return cupsToAmount(quantity, item);
    }
  })();
  // Conversions produce things like 28.349999; one decimal place is plenty for storage.
  // Spoons keep two, so ¼ tsp stays 0.25.
  const places = amount.unit === "tsp" || amount.unit === "tbsp" ? 2 : 1;
  return { ...amount, quantity: roundTo(amount.quantity, places) };
}

/**
 * Turn an old-style spoon amount stored as ml back into spoons: 2.5 ml → ½ tsp, 15 ml → 1 tbsp.
 * Recipes saved before 4 Dec 2026 stored tsp/tbsp as ml. Only small amounts in ¼-teaspoon
 * steps (1.25 ml) are treated as spoons; anything else is left as real ml.
 */
export function mlToSpoons(amount: Amount): Amount {
  const { quantity, unit } = amount;
  const isQuarterTeaspoons = Math.abs(quantity / 1.25 - Math.round(quantity / 1.25)) < 0.001;
  if (unit !== "ml" || quantity > 15 || !isQuarterTeaspoons) return amount;
  if (quantity === 15) return { quantity: 1, unit: "tbsp" };
  return { quantity: quantity / 5, unit: "tsp" };
}

/** °F to °C, rounded to the nearest 5 °C, which is how oven dials work (350 °F → 175 °C). */
export function fahrenheitToCelsius(f: number): number {
  return Math.round(((f - 32) * 5) / 9 / 5) * 5;
}

/**
 * Parse what someone types as a quantity: "250", "1.5", "1/2" or "1 1/2".
 * Returns null if it isn't a positive number.
 */
export function parseQuantity(text: string): number | null {
  const trimmed = text.trim();
  // Optional whole number, then an optional fraction: "1 1/2", "1/2", "3"
  const fraction = trimmed.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (fraction) {
    const whole = Number(fraction[1] ?? 0);
    const denominator = Number(fraction[3]);
    if (denominator === 0) return null;
    return whole + Number(fraction[2]) / denominator;
  }
  if (!/^\d*\.?\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value > 0 ? value : null;
}

/** Format a number with up to 2 decimal places and no trailing zeros: 2.50 → "2.5" */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-GB", { maximumFractionDigits: 2 });
}

const FRACTIONS: Record<number, string> = { 0.25: "¼", 0.5: "½", 0.75: "¾" };

/** 1.5 → "1½", 0.25 → "¼". Falls back to decimals for anything that isn't a quarter. */
export function formatSpoonNumber(value: number): string {
  const whole = Math.floor(value);
  const fraction = FRACTIONS[Math.round((value - whole) * 100) / 100];
  if (value - whole < 0.001) return String(whole);
  if (!fraction) return formatNumber(value);
  return whole === 0 ? fraction : `${whole}${fraction}`;
}

/**
 * Teaspoons as spoons you'd actually use: 4 tsp → "1 tbsp + 1 tsp", 1.5 tsp → "1½ tsp".
 * Used where tsp and tbsp have been added together (the shopping list).
 */
export function formatTeaspoonsAsSpoons(tsp: number): string {
  const tbsp = Math.floor(tsp / 3 + 0.001);
  const rest = Math.round((tsp - tbsp * 3) * 100) / 100;
  if (tbsp === 0) return `${formatSpoonNumber(rest)} tsp`;
  return rest > 0 ? `${tbsp} tbsp + ${formatSpoonNumber(rest)} tsp` : `${tbsp} tbsp`;
}

/** Format a stored amount for display, switching to kg / l from 1000 g / ml upwards. */
export function formatAmount(amount: Amount): string {
  const { quantity, unit } = amount;
  if (unit === "count") return formatNumber(quantity);
  if (unit === "tsp" || unit === "tbsp") return `${formatSpoonNumber(quantity)} ${unit}`;
  if (quantity >= 1000) return `${formatNumber(quantity / 1000)} ${unit === "g" ? "kg" : "l"}`;
  return `${formatNumber(quantity)} ${unit}`;
}
