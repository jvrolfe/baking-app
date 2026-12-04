// The recipe data model. See SPEC.md ("Data model") for the reasoning.
// Everything here is stored in metric base units only: g, ml, or a plain count.
// kg and l only appear when we format numbers for display.

/** The only units we ever store. */
export type Unit = "g" | "ml" | "count";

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
};
