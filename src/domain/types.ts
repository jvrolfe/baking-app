// The recipe data model. See SPEC.md ("Data model") for the reasoning.
// Amounts are stored in g, ml, tsp, tbsp or a plain count. Spoons are kept as written
// (not turned into ml). kg and l only appear when we format numbers for display.

/** The only units we ever store. */
export type Unit = "g" | "ml" | "tsp" | "tbsp" | "count";

export type Amount = {
  quantity: number;
  unit: Unit;
};

export type Ingredient = {
  id: string;
  /** e.g. "plain flour", "eggs" */
  item: string;
  /** null means quantity-less, e.g. "a pinch of salt" or "salt to taste" */
  amount: Amount | null;
  /** Free text such as "a pinch", "softened", "at room temperature" */
  note?: string;
};

export type StepKind = "active" | "passive";

/**
 * How a step's time changes when you make more (or less):
 * - "fixed":  same time whatever the batch size (e.g. "chill for 1 hour")
 * - "little": a bit longer, the default (mixing a bigger bowl, a fuller oven)
 * - "lot":    much longer, because it's done per item (scooping, piping, dipping)
 */
export type TimeScaling = "fixed" | "little" | "lot";

export type Step = {
  id: string;
  instruction: string;
  durationMins: number;
  /** active = needs your hands (mixing, shaping); passive = proving, chilling, baking */
  kind: StepKind;
  /** Set only on steps that use the oven. Its presence is how the planner spots oven use. */
  ovenTempC?: number;
  /** ids of steps in the same recipe that must finish before this one starts. [] = can start straight away. */
  after: string[];
  /** How the time grows with batch size. Missing = "little" (so recipes saved before this existed still work). */
  timeScaling?: TimeScaling;
};

export type Recipe = {
  id: string;
  name: string;
  /** e.g. { quantity: 24, label: "cookies" }. Split so scaling can divide numbers, not parse text. */
  yield: { quantity: number; label: string };
  ingredients: Ingredient[];
  steps: Step[];
  notes?: string;
  tags: string[];
  /**
   * How far the recipe can get the evening before: that step, plus every step it waits for.
   * Missing = it all happens on the day.
   */
  makeAhead?: { upToStepId: string };
};

/** A recipe and how many you want to make of it, e.g. 36 cookies. Used by the shopping list and planner. */
export type BakeChoice = { recipe: Recipe; targetQuantity: number };
