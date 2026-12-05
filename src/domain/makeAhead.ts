// Splitting a bake day into "the evening before" and "the day itself".
// A recipe's makeAhead step, plus everything it waits for, happens in the evening.
// The rest happens the next day, picking up where the evening left off.
// A recipe without a makeAhead step can still go in the evening: the whole bake happens then.

import { planBakes, type PlanOptions, type Schedule } from "./scheduler";
import type { BakeChoice, Recipe } from "./types";

/** Split a recipe into its evening part and its day part. Either can be null (nothing to do). */
export function splitForEvening(recipe: Recipe): { evening: Recipe | null; day: Recipe | null } {
  const target = recipe.steps.find((s) => s.id === recipe.makeAhead?.upToStepId);
  if (!target) return { evening: null, day: recipe };

  // The target step and everything it (indirectly) waits for.
  const byId = new Map(recipe.steps.map((s) => [s.id, s]));
  const eveningIds = new Set<string>();
  const visit = (id: string) => {
    if (eveningIds.has(id)) return;
    eveningIds.add(id);
    byId.get(id)?.after.forEach(visit);
  };
  visit(target.id);

  const eveningSteps = recipe.steps.filter((s) => eveningIds.has(s.id));
  const daySteps = recipe.steps
    .filter((s) => !eveningIds.has(s.id))
    // Anything a day step waited for that was done in the evening is already finished.
    .map((s) => ({ ...s, after: s.after.filter((a) => !eveningIds.has(a)) }));

  return {
    evening: { ...recipe, steps: eveningSteps },
    day: daySteps.length > 0 ? { ...recipe, steps: daySteps } : null,
  };
}

export type BakeDayBake = BakeChoice & { evening: boolean };

/** One session's plan. `origin[bakeIndex]` = which of the chosen bakes each lane is. */
export type Session = { schedule: Schedule; origin: number[] };

export type TwoPartPlan = {
  /** null when nothing starts the evening before */
  evening: (Session & { overnight: Set<string>; doneBy: number }) | null;
  day: Session;
};

/** Plan the evening (if any bakes start early) and the day. */
export function planWithEvening(bakes: BakeDayBake[], options: PlanOptions): TwoPartPlan {
  const eveningBakes: BakeChoice[] = [];
  const eveningOrigin: number[] = [];
  const dayBakes: BakeChoice[] = [];
  const dayOrigin: number[] = [];

  bakes.forEach((bake, index) => {
    const { evening, day } = !bake.evening
      ? { evening: null, day: bake.recipe }
      : bake.recipe.makeAhead
        ? splitForEvening(bake.recipe) // prep tonight, finish tomorrow
        : { evening: bake.recipe, day: null }; // the whole bake tonight
    if (evening) {
      eveningBakes.push({ recipe: evening, targetQuantity: bake.targetQuantity });
      eveningOrigin.push(index);
    }
    if (day) {
      dayBakes.push({ recipe: day, targetQuantity: bake.targetQuantity });
      dayOrigin.push(index);
    }
  });

  const day: Session = { schedule: planBakes(dayBakes, options), origin: dayOrigin };
  if (eveningBakes.length === 0) return { evening: null, day };

  const schedule = planBakes(eveningBakes, options);

  // "Overnight" steps: waiting steps (not oven) that finish a bake's evening part, like
  // "chill until set". You don't stay up for those, so they don't count towards bedtime.
  const overnight = new Set<string>();
  eveningBakes.forEach(({ recipe }, bakeIndex) => {
    const waitedFor = new Set(recipe.steps.flatMap((s) => s.after));
    for (const step of recipe.steps) {
      if (step.kind === "passive" && step.ovenTempC === undefined && !waitedFor.has(step.id)) {
        overnight.add(`${bakeIndex}:${step.id}`);
      }
    }
  });
  const doneBy = Math.max(0, ...schedule.items.filter((i) => !overnight.has(i.key)).map((i) => i.end));

  return { evening: { schedule, origin: eveningOrigin, overnight, doneBy }, day };
}
