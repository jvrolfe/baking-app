// The "bake day": which recipes you're making and how many of each. Picked once,
// then used by both the shopping list and the planner. Kept in localStorage
// (small, simple, survives closing the browser) along with shopping ticks and planner settings.

import { useEffect, useState } from "react";

export type BakeDayChoice = {
  recipeId: string;
  quantity: number;
  /** Start this bake the evening before (only offered for recipes with a make-ahead step) */
  evening?: boolean;
};

export type PlannerSettings = {
  mode: "start" | "readyBy";
  time: string; // "HH:MM"
  preheatMins: number;
  ovenTrays: number; // how many trays fit in the oven at once
  eveningStart: string; // "HH:MM" for the evening-before session
};

export type BakeDayState = {
  choices: BakeDayChoice[];
  ticked: string[]; // shopping list item keys
  done: string[]; // planner item keys you've marked as done
  planner: PlannerSettings;
};

const STORAGE_KEY = "baking-app:bake-day";

const DEFAULT_STATE: BakeDayState = {
  choices: [],
  ticked: [],
  done: [],
  planner: { mode: "start", time: "09:00", preheatMins: 15, ovenTrays: 2, eveningStart: "19:00" },
};

function load(): BakeDayState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return DEFAULT_STATE;
    // Spread over the defaults so older saved data missing a field still works.
    const parsed = JSON.parse(saved);
    return { ...DEFAULT_STATE, ...parsed, planner: { ...DEFAULT_STATE.planner, ...parsed.planner } };
  } catch {
    return DEFAULT_STATE;
  }
}

/**
 * React hook: returns the bake day and a function to change it.
 * Every change is saved straight away.
 */
export function useBakeDay() {
  const [state, setState] = useState<BakeDayState>(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const update = (changes: Partial<BakeDayState>) => setState((s) => ({ ...s, ...changes }));
  return [state, update] as const;
}
