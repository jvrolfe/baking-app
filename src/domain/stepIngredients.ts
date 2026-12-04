// Which ingredients each method step uses, so the step can show the amounts right there
// ("Beat the butter and sugar" → 125 g salted butter, 55 g caster sugar).
//
// Recipes don't record this link, so it's worked out from the step's wording:
// 1. Whole names first: "milk chocolate", "chocolate chips", plus a few nicknames
//    ("bicarb", "cocoa", "vanilla") and group words ("spices", "raising agents").
// 2. Then the last word of a name on its own: "the butter" → salted butter,
//    "the sugars" (plural) → every sugar in the recipe.
// Each ingredient is shown once, at the first step that mentions it (that's when you
// weigh it out). If the step already says how much ("pour in 120 g cream"), no chip is
// added, as the step text says it (and gets scaled, see scaleAmountsInText).

import { scaleFactor, scaleIngredients, roundAmount } from "./scaling";
import type { Amount, Ingredient, Recipe, Unit } from "./types";
import { formatAmount } from "./units";

export type StepAmounts = {
  /** The step's text with any amounts in it scaled to the batch size */
  instruction: string;
  /** Ingredients first used in this step, already scaled */
  uses: Ingredient[];
};

// --- words -------------------------------------------------------------------

type Token = { word: string; plural: boolean };

/** Words and numbers: "Add 1½ tsp vanilla" → add, 1, ½, tsp, vanilla */
function tokenise(text: string): Token[] {
  const raw = text.toLowerCase().match(/[a-z]+(?:-[a-z]+)*|\d+(?:\.\d+)?|[½¼¾]/g) ?? [];
  return raw.map(singular);
}

/** "eggs" → egg (plural); "glass" stays as it is. Rough, but fine for ingredient words. */
function singular(word: string): Token {
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return { word: word.slice(0, -1), plural: true };
  return { word, plural: false };
}

const nameWords = (ingredient: Ingredient) => tokenise(ingredient.item).map((t) => t.word);

/** Nicknames steps use for an ingredient: "bicarb" for bicarbonate of soda. */
const NICKNAMES: [RegExp, string[]][] = [
  [/vanilla/, ["vanilla"]],
  [/bicarbonate|baking soda/, ["bicarb", "bicarbonate"]],
  [/cocoa/, ["cocoa"]],
  [/treacle|molasses/, ["treacle", "molasses"]],
];

/** Words that stand for several ingredients at once. */
const GROUPS: [string[], RegExp][] = [
  [["raising", "agent"], /baking powder|bicarbonate|baking soda|cream of tartar/],
  [["spice"], /^ground |nutmeg|cinnamon|clove|allspice|cardamom|pepper|mixed spice/],
];

/** Words allowed between an amount and the ingredient: "110 g of the brown butter". */
const FILLER = new Set(["of", "the", "a", "chopped", "melted", "soft", "softened", "warm", "cold", "cubed", "brown"]);
const UNITS = new Set(["g", "kg", "ml", "l", "tsp", "tbsp"]);
const isNumber = (word: string) => /^\d|^[½¼¾]$/.test(word);

/** True when the step gives its own amount just before position `start`: "pour in 120 g cream". */
function hasOwnAmount(tokens: Token[], start: number): boolean {
  let i = start - 1;
  while (i >= 0 && FILLER.has(tokens[i].word)) i--;
  return i >= 1 && UNITS.has(tokens[i].word) && isNumber(tokens[i - 1].word);
}

/** Every place `phrase` appears in `tokens` (not overlapping words already matched). */
function findPhrase(tokens: Token[], phrase: string[], taken: boolean[]): number[] {
  const starts: number[] = [];
  outer: for (let i = 0; i + phrase.length <= tokens.length; i++) {
    for (let j = 0; j < phrase.length; j++) {
      if (taken[i + j] || tokens[i + j].word !== phrase[j]) continue outer;
    }
    starts.push(i);
  }
  return starts;
}

/** Kitchen things that share a word with an ingredient: "baking paper" isn't wax paper. */
const NOT_INGREDIENTS = [["baking", "paper"], ["greaseproof", "paper"], ["parchment", "paper"], ["cookie", "dough"]];

/** "lightly butter it", "flour the tin": the verb, not the ingredient. */
const VERB_USES = /\b(butter|flour|oil|grease)\s+(it|them|the\s+(?:tins?|trays?|pans?|moulds?))\b/gi;

/** Indexes of the ingredients one step mentions, and whether the step gives each one's amount itself. */
function mentionsIn(instruction: string, ingredients: Ingredient[], shown: Set<number>): Map<number, { ownAmount: boolean }> {
  const tokens = tokenise(instruction.replace(VERB_USES, ""));
  const taken = tokens.map(() => false); // words already matched to something
  const found = new Map<number, { ownAmount: boolean }>();
  const names = ingredients.map(nameWords);

  // An ingredient can be mentioned twice ("Vanilla dough: … add ½ tsp vanilla"): if any
  // mention gives its own amount, the step text covers it.
  const claim = (start: number, length: number, indexes: number[]) => {
    for (let k = start; k < start + length; k++) taken[k] = true;
    const ownAmount = hasOwnAmount(tokens, start);
    for (const i of indexes) found.set(i, { ownAmount: ownAmount || !!found.get(i)?.ownAmount });
  };

  for (const words of NOT_INGREDIENTS) {
    for (const start of findPhrase(tokens, words, taken)) claim(start, words.length, []);
  }

  // 1. Whole names (longest first, so "chocolate chips" wins over "chocolate"), nicknames and
  // group words. One-word names wait for step 2, so "flaky salt" can pick flaky sea salt over salt.
  const phrases: { words: string[]; indexes: number[] }[] = [
    ...names.flatMap((words, i) => (words.length > 1 ? [{ words, indexes: [i] }] : [])),
    ...ingredients.flatMap((ingredient, i) =>
      NICKNAMES.filter(([pattern]) => pattern.test(ingredient.item.toLowerCase())).flatMap(([, nicknames]) =>
        nicknames.map((nickname) => ({ words: [nickname], indexes: [i] })),
      ),
    ),
    ...GROUPS.map(([words, pattern]) => ({
      words,
      indexes: ingredients.flatMap((ingredient, i) => (pattern.test(ingredient.item.toLowerCase()) ? [i] : [])),
    })),
  ].filter((p) => p.words.length > 0 && p.indexes.length > 0);
  phrases.sort((a, b) => b.words.length - a.words.length);
  for (const phrase of phrases) {
    for (const start of findPhrase(tokens, phrase.words, taken)) claim(start, phrase.words.length, phrase.indexes);
  }

  // 2. A name's last word on its own: "the butter", "the sugars"
  tokens.forEach((token, at) => {
    if (taken[at]) return;
    // Ingredients already given an earlier step are out: "sprinkle with sugar" at the end is the same sugar.
    let candidates = names.flatMap((words, i) => (words.at(-1) === token.word && !shown.has(i) ? [i] : []));
    if (candidates.length === 0) return;
    if (token.plural) {
      // "Mix the sugars": all of them, except ones kept for later ("icing sugar, for rolling"),
      // unless nothing else is left ("put the rolling sugars in bowls").
      const forNow = candidates.filter((i) => !/^for\b/i.test(ingredients[i].note ?? ""));
      if (forNow.length > 0) candidates = forNow;
      return claim(at, 1, candidates);
    }
    if (candidates.length === 1) return claim(at, 1, candidates);
    // Several with that last word ("salt" and "flaky sea salt"): prefer the one whose other words
    // appear just before, then the plainest name.
    const before = new Set(tokens.slice(Math.max(0, at - 3), at).map((t) => t.word));
    const score = (i: number) => {
      const others = names[i].slice(0, -1);
      const matched = others.filter((w) => before.has(w)).length;
      return matched * 100 - (others.length - matched);
    };
    const best = Math.max(...candidates.map(score));
    claim(at, 1, candidates.filter((i) => score(i) === best));
  });

  return found;
}

// --- scaling amounts written in text ----------------------------------------

const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75 };

/**
 * Scale amounts written into text: "Weigh 110 g of the brown butter" at ×2 → "220 g".
 * Ball sizes ("Scoop 45 g balls") stay put: a bigger batch makes more balls, not bigger ones.
 */
export function scaleAmountsInText(text: string, factor: number): string {
  if (factor === 1) return text;
  return text.replace(
    /(\d+(?:\.\d+)?|[½¼¾])\s?(kg|g|ml|l|tsp|tbsp)\b(?!\s+balls?\b)/g,
    (_match, number: string, unit: string) => {
      const quantity = FRACTIONS[number] ?? Number(number);
      // kg and l are stored as g and ml; formatAmount turns big ones back into kg/l.
      const amount: Amount =
        unit === "kg" ? { quantity: quantity * 1000, unit: "g" }
        : unit === "l" ? { quantity: quantity * 1000, unit: "ml" }
        : { quantity, unit: unit as Unit };
      return formatAmount(roundAmount({ ...amount, quantity: amount.quantity * factor }));
    },
  );
}

// -----------------------------------------------------------------------------

/** For each step id: its scaled text and the (scaled) ingredients it first uses. */
export function amountsByStep(recipe: Recipe, targetQuantity: number): Map<string, StepAmounts> {
  const factor = scaleFactor(recipe, targetQuantity);
  const scaled = scaleIngredients(recipe, targetQuantity).map((i) =>
    i.note ? { ...i, note: scaleAmountsInText(i.note, factor) } : i,
  );
  const shown = new Set<number>(); // ingredients already given a step
  const result = new Map<string, StepAmounts>();

  for (const step of recipe.steps) {
    const uses: Ingredient[] = [];
    for (const [index, { ownAmount }] of mentionsIn(step.instruction, recipe.ingredients, shown)) {
      if (shown.has(index)) continue;
      shown.add(index);
      if (!ownAmount) uses.push(scaled[index]);
    }
    // Keep them in the ingredients list's order, like a recipe card
    uses.sort((a, b) => scaled.indexOf(a) - scaled.indexOf(b));
    result.set(step.id, { instruction: scaleAmountsInText(step.instruction, factor), uses });
  }
  return result;
}
