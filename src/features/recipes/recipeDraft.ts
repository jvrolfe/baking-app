// The recipe form edits a "draft": the same shape as a Recipe, but every field is
// the raw text from its input box. Text only becomes numbers and metric amounts
// when you press Save (draftToRecipe), so half-typed values like "1/" never break anything.

import type { Ingredient, Recipe, Step, StepKind, TimeScaling } from "../../domain/types";
import {
  fahrenheitToCelsius,
  parseQuantity,
  toBaseAmount,
  type EntryUnit,
} from "../../domain/units";

export type IngredientDraft = {
  id: string;
  quantity: string; // blank = quantity-less ("a pinch of salt")
  unit: EntryUnit;
  item: string;
  note: string;
};

export type StepDraft = {
  id: string;
  instruction: string;
  durationMins: string;
  kind: StepKind;
  usesOven: boolean;
  ovenTemp: string;
  ovenTempUnit: "C" | "F"; // °F is accepted on entry only, then converted
  after: string[];
  timeScaling: TimeScaling;
};

export type RecipeDraft = {
  id: string;
  name: string;
  yieldQuantity: string;
  yieldLabel: string;
  ingredients: IngredientDraft[];
  steps: StepDraft[];
  notes: string;
  tags: string; // comma-separated while editing
  /** Step id the recipe can get up to the evening before; "" = none */
  makeAheadUpTo: string;
};

const newId = () => crypto.randomUUID();

export function emptyIngredient(): IngredientDraft {
  return { id: newId(), quantity: "", unit: "g", item: "", note: "" };
}

/** A new step starts after the previous one, so simple recipes need no extra clicks. */
export function emptyStep(previous?: StepDraft): StepDraft {
  return {
    id: newId(),
    instruction: "",
    durationMins: "",
    kind: "active",
    usesOven: false,
    ovenTemp: "",
    ovenTempUnit: "C",
    after: previous ? [previous.id] : [],
    timeScaling: "little",
  };
}

export function emptyDraft(): RecipeDraft {
  return {
    id: newId(),
    name: "",
    yieldQuantity: "",
    yieldLabel: "",
    ingredients: [emptyIngredient()],
    steps: [emptyStep()],
    notes: "",
    tags: "",
    makeAheadUpTo: "",
  };
}

/**
 * Remove a step. Anything that waited for it now waits for whatever *it* waited for,
 * so deleting step 2 of 1 → 2 → 3 leaves 1 → 3 rather than letting 3 start straight away.
 */
export function removeStep(steps: StepDraft[], id: string): StepDraft[] {
  const removed = steps.find((s) => s.id === id);
  if (!removed) return steps;
  return steps
    .filter((s) => s.id !== id)
    .map((s) =>
      s.after.includes(id)
        ? { ...s, after: [...new Set([...s.after.filter((a) => a !== id), ...removed.after])] }
        : s,
    );
}

/** Load a stored recipe into the form. Stored values are already metric. */
export function recipeToDraft(recipe: Recipe): RecipeDraft {
  return {
    id: recipe.id,
    name: recipe.name,
    yieldQuantity: String(recipe.yield.quantity),
    yieldLabel: recipe.yield.label,
    ingredients: recipe.ingredients.map((i) => ({
      id: i.id,
      quantity: i.amount ? String(i.amount.quantity) : "",
      unit: i.amount?.unit ?? "g",
      item: i.item,
      note: i.note ?? "",
    })),
    steps: recipe.steps.map((s) => ({
      id: s.id,
      instruction: s.instruction,
      durationMins: String(s.durationMins),
      kind: s.kind,
      usesOven: s.ovenTempC !== undefined,
      ovenTemp: s.ovenTempC !== undefined ? String(s.ovenTempC) : "",
      ovenTempUnit: "C",
      after: s.after,
      timeScaling: s.timeScaling ?? "little",
    })),
    notes: recipe.notes ?? "",
    tags: recipe.tags.join(", "),
    makeAheadUpTo: recipe.makeAhead?.upToStepId ?? "",
  };
}

// A "discriminated union": check `ok` and TypeScript knows which of the other fields exist.
export type DraftResult = { ok: true; recipe: Recipe } | { ok: false; errors: string[] };

/** Validate the form and convert it to a metric Recipe ready to save. */
export function draftToRecipe(draft: RecipeDraft): DraftResult {
  const errors: string[] = [];

  const name = draft.name.trim();
  if (!name) errors.push("Give the recipe a name.");

  const yieldQuantity = parseQuantity(draft.yieldQuantity);
  if (yieldQuantity === null) errors.push('"Makes" needs a number, e.g. 24.');
  const yieldLabel = draft.yieldLabel.trim();
  if (!yieldLabel) errors.push('Say what it makes, e.g. "cookies" or "loaf".');

  // Rows left completely empty are ignored rather than treated as errors.
  const ingredients: Ingredient[] = [];
  const keptIngredients = draft.ingredients.filter((i) => i.item.trim() || i.quantity.trim());
  for (const [index, i] of keptIngredients.entries()) {
    const label = `Ingredient ${index + 1}`;
    const item = i.item.trim();
    const note = i.note.trim() || undefined;
    if (!item) {
      errors.push(`${label}: what is it?`);
      continue;
    }
    if (!i.quantity.trim()) {
      ingredients.push({ id: i.id, item, amount: null, note }); // quantity-less
      continue;
    }
    const quantity = parseQuantity(i.quantity);
    if (quantity === null) {
      errors.push(`${label} (${item}): "${i.quantity}" isn't a number.`);
      continue;
    }
    ingredients.push({ id: i.id, item, amount: toBaseAmount(quantity, i.unit, item), note });
  }

  const keptSteps = draft.steps.filter((s) => s.instruction.trim() || s.durationMins.trim());
  const keptIds = new Set(keptSteps.map((s) => s.id));
  const steps: Step[] = [];
  for (const [index, s] of keptSteps.entries()) {
    const label = `Step ${index + 1}`;
    const instruction = s.instruction.trim();
    if (!instruction) {
      errors.push(`${label}: what do you do?`);
      continue;
    }
    const duration = Number(s.durationMins);
    if (!s.durationMins.trim() || !Number.isInteger(duration) || duration < 0) {
      errors.push(`${label}: duration should be a whole number of minutes.`);
      continue;
    }
    let ovenTempC: number | undefined;
    if (s.usesOven) {
      const temp = Number(s.ovenTemp);
      if (!s.ovenTemp.trim() || !(temp > 0)) {
        errors.push(`${label}: what's the oven temperature?`);
        continue;
      }
      ovenTempC = s.ovenTempUnit === "F" ? fahrenheitToCelsius(temp) : temp;
    }
    steps.push({
      id: s.id,
      instruction,
      durationMins: duration,
      kind: s.kind,
      ...(ovenTempC !== undefined && { ovenTempC }), // only include the field when it's set
      after: s.after.filter((a) => keptIds.has(a)), // drop links to blank rows we skipped
      timeScaling: s.timeScaling,
    });
  }

  if (errors.length > 0) return { ok: false, errors };

  const tags = draft.tags
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  return {
    ok: true,
    recipe: {
      id: draft.id,
      name,
      yield: { quantity: yieldQuantity!, label: yieldLabel }, // `!` = "not null": checked above
      ingredients,
      steps,
      notes: draft.notes.trim() || undefined,
      tags,
      // Only keep it if that step survived (wasn't a blank row we skipped)
      ...(keptIds.has(draft.makeAheadUpTo) && { makeAhead: { upToStepId: draft.makeAheadUpTo } }),
    },
  };
}
