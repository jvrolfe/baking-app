// The "bake day": which recipes you're making and how many of each. Picked once,
// then used by both the shopping list and the planner. Kept in localStorage
// (small, simple, survives closing the browser) along with shopping ticks and planner settings.

import { useEffect, useState } from "react";

export type BakeDayChoice = {
  recipeId: string;
  quantity: number;
  /** Do this bake the evening before: up to its make-ahead step if it has one, otherwise all of it */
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

/** Fill in anything missing (e.g. data saved by an older version) from the defaults. */
export function withDefaults(saved: Partial<BakeDayState>): BakeDayState {
  return { ...DEFAULT_STATE, ...saved, planner: { ...DEFAULT_STATE.planner, ...saved.planner } };
}

/** The bake day as saved on this device. */
export function loadBakeDay(): BakeDayState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? withDefaults(JSON.parse(saved)) : DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

/** Replace the bake day saved on this device (used when copying from another device). */
export function saveBakeDay(state: BakeDayState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/**
 * React hook: returns the bake day and a function to change it.
 * Every change is saved straight away.
 */
export function useBakeDay() {
  const [state, setState] = useState<BakeDayState>(loadBakeDay);

  useEffect(() => {
    saveBakeDay(state);
  }, [state]);

  const update = (changes: Partial<BakeDayState>) => setState((s) => ({ ...s, ...changes }));
  return [state, update] as const;
}
