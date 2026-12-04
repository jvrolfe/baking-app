// The day planner. Turns several recipes into one timed schedule that respects:
//   1. Step dependencies within each recipe ("after" links).
//   2. One pair of hands: hands-on steps never overlap each other.
//      Waiting steps (proving, chilling, baking) can overlap anything.
//   3. One oven: oven steps at different temperatures never overlap. Steps at the
//      same temperature can share it, as long as their trays fit (the oven holds
//      `ovenTrays`). A batch with more trays than that bakes in rounds, so its bake
//      takes rounds × the recipe's bake time. The oven needs a preheat before baking
//      whenever it's cold or was last set to a different temperature. Once hot, it's left on.
//
// Approach: "list scheduling". Repeatedly look at every step whose dependencies are
// already scheduled, work out the earliest time each could start without breaking a
// rule, and place the one that can start soonest. Ties go to the step with the longest
// chain of work still behind it (its "tail"), because delaying that would delay the day most.
// It's a greedy heuristic, not a guaranteed optimum, but it's predictable and quick.
//
// All times are minutes from the start of the plan (0). The UI turns them into clock times.

import { traysForBake } from "./equipment";
import { scaleFactor, scaleSteps } from "./scaling";
import type { BakeChoice } from "./types";

export type ScheduledItem = {
  /** Unique within the plan */
  key: string;
  /** Index of the bake in the input list, or -1 for oven preheats */
  bakeIndex: number;
  recipeName: string;
  label: string;
  start: number;
  end: number;
  kind: "active" | "passive";
  ovenTempC?: number;
  /** For oven steps: how many oven shelves/tray spaces it takes up */
  ovenTrays?: number;
  isPreheat: boolean;
};

export type Schedule = {
  items: ScheduledItem[]; // sorted by start time
  totalMins: number;
};

export type PlanOptions = {
  preheatMins: number;
  /** How many trays fit in the oven at once. Default 2. */
  ovenTrays?: number;
};

// Internal: one step from one bake, with dependency keys made unique across bakes.
type Task = {
  key: string;
  bakeIndex: number;
  recipeName: string;
  label: string;
  duration: number;
  kind: "active" | "passive";
  ovenTempC?: number;
  ovenTrays?: number;
  deps: string[];
};

const taskKey = (bakeIndex: number, stepId: string) => `${bakeIndex}:${stepId}`;

// Step times come from scaleSteps, so a double batch takes realistically longer.
// Oven steps are the exception when the batch needs more trays than the oven holds:
// then it bakes in rounds, each taking the recipe's full bake time.
function toTasks(bakes: BakeChoice[], ovenCapacity: number): Task[] {
  return bakes.flatMap(({ recipe, targetQuantity }, bakeIndex) => {
    const trays = traysForBake(
      recipe.steps.map((s) => s.instruction),
      scaleFactor(recipe, targetQuantity),
    );
    const rounds = Math.max(1, Math.ceil(trays / ovenCapacity));
    // Tins and moulds (no trays) still take up a space in the oven.
    const traysPerRound = Math.min(Math.max(trays, 1), ovenCapacity);
    return scaleSteps(recipe, targetQuantity).map((step, i) => {
      const inOven = step.ovenTempC !== undefined;
      return {
        key: taskKey(bakeIndex, step.id),
        bakeIndex,
        recipeName: recipe.name,
        label: inOven && rounds > 1 ? `${step.instruction} (${rounds} rounds)` : step.instruction,
        duration: inOven && rounds > 1 ? recipe.steps[i].durationMins * rounds : step.durationMins,
        kind: step.kind,
        ovenTempC: step.ovenTempC,
        ovenTrays: inOven ? traysPerRound : undefined,
        deps: step.after.map((id) => taskKey(bakeIndex, id)),
      };
    });
  });
}

/** Longest total duration from the start of each task to the end of its recipe. */
function tailLengths(tasks: Task[]): Map<string, number> {
  const tails = new Map<string, number>();
  const dependants = new Map<string, Task[]>();
  for (const t of tasks) for (const d of t.deps) dependants.set(d, [...(dependants.get(d) ?? []), t]);
  const tail = (t: Task): number => {
    const known = tails.get(t.key);
    if (known !== undefined) return known;
    const after = Math.max(0, ...(dependants.get(t.key) ?? []).map(tail));
    tails.set(t.key, t.duration + after);
    return t.duration + after;
  };
  tasks.forEach(tail);
  return tails;
}

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  aStart < bEnd && bStart < aEnd;

/**
 * Plan the bakes (each at its chosen quantity), starting at minute 0.
 * For a "ready by" plan, call this then shift every time so the last item ends at the target.
 */
export function planBakes(bakes: BakeChoice[], options: PlanOptions): Schedule {
  const { preheatMins } = options;
  const ovenCapacity = Math.max(1, options.ovenTrays ?? 2);
  const tasks = toTasks(bakes, ovenCapacity);
  const tails = tailLengths(tasks);
  const placed = new Map<string, ScheduledItem>();
  const items: ScheduledItem[] = [];

  // Everything that has used the oven so far (bakes and preheats), in time order.
  const ovenUse = () => items.filter((i) => i.ovenTempC !== undefined);

  /** Can `task` start at `t`? If it uses the oven, also says whether it needs a preheat first. */
  function check(task: Task, t: number): { ok: boolean; preheat: boolean } {
    const end = t + task.duration;
    if (task.kind === "active") {
      const clash = items.some((i) => i.kind === "active" && overlaps(t, end, i.start, i.end));
      if (clash) return { ok: false, preheat: false };
    }
    if (task.ovenTempC === undefined) return { ok: true, preheat: false };

    const oven = ovenUse();
    // Oven bookings are made in time order, so a new one can't start before the latest one started.
    const latest = oven.at(-1);
    if (latest && t < latest.start) return { ok: false, preheat: false };
    // Anything still in the oven at time t must be a bake at the same temperature.
    const running = oven.filter((i) => overlaps(t, end, i.start, i.end));
    if (running.some((i) => i.isPreheat || i.ovenTempC !== task.ovenTempC)) return { ok: false, preheat: false };
    if (running.length > 0) {
      // Share the oven only if every tray fits.
      const traysIn = running.reduce((n, i) => n + (i.ovenTrays ?? 1), 0);
      return { ok: traysIn + (task.ovenTrays ?? 1) <= ovenCapacity, preheat: false };
    }

    // Oven is free at t. Already hot at the right temperature? Otherwise it needs a preheat
    // that fits between the last oven use and t (and can't start before the plan does).
    if (latest && latest.ovenTempC === task.ovenTempC) return { ok: true, preheat: false };
    const preheatStart = t - preheatMins;
    const ovenFreeFrom = Math.max(0, ...oven.map((i) => i.end));
    const fits = preheatStart >= 0 && preheatStart >= ovenFreeFrom;
    return { ok: fits, preheat: true };
  }

  /** Earliest start for a task, trying its ready time and then every moment something else frees up. */
  function earliestStart(task: Task): { start: number; preheat: boolean } {
    const ready = Math.max(0, ...task.deps.map((d) => placed.get(d)!.end));
    // preheatMins on its own = "preheat from the very start of the day"
    const candidates = new Set([ready, ready + preheatMins, preheatMins]);
    for (const i of items) {
      candidates.add(i.end);
      candidates.add(i.end + preheatMins);
      candidates.add(i.start);
    }
    const sorted = [...candidates].filter((c) => c >= ready).sort((a, b) => a - b);
    for (const t of sorted) {
      const result = check(task, t);
      if (result.ok) return { start: t, preheat: result.preheat };
    }
    // Unreachable in practice: the last candidate is after everything else has finished.
    throw new Error(`Couldn't fit "${task.label}" into the plan`);
  }

  const remaining = new Set(tasks.map((t) => t.key));
  const byKey = new Map(tasks.map((t) => [t.key, t]));

  while (remaining.size > 0) {
    // Steps whose dependencies are all placed
    const ready = [...remaining].map((k) => byKey.get(k)!).filter((t) => t.deps.every((d) => placed.has(d)));
    if (ready.length === 0) throw new Error("Some steps depend on each other in a loop");

    // Pick the one that can start soonest; on a tie, the one with more work behind it.
    let best: { task: Task; start: number; preheat: boolean } | null = null;
    for (const task of ready) {
      const { start, preheat } = earliestStart(task);
      const better =
        !best ||
        start < best.start ||
        (start === best.start && tails.get(task.key)! > tails.get(best.task.key)!);
      if (better) best = { task, start, preheat };
    }
    const { task, start, preheat } = best!;

    if (preheat) {
      items.push({
        key: `preheat:${task.key}`,
        bakeIndex: -1,
        recipeName: "Oven",
        label: `Preheat the oven to ${task.ovenTempC} °C`,
        start: start - preheatMins,
        end: start,
        kind: "passive",
        ovenTempC: task.ovenTempC,
        isPreheat: true,
      });
    }
    const item: ScheduledItem = {
      key: task.key,
      bakeIndex: task.bakeIndex,
      recipeName: task.recipeName,
      label: task.label,
      start,
      end: start + task.duration,
      kind: task.kind,
      ovenTempC: task.ovenTempC,
      ovenTrays: task.ovenTrays,
      isPreheat: false,
    };
    items.push(item);
    placed.set(task.key, item);
    remaining.delete(task.key);
    items.sort((a, b) => a.start - b.start || a.end - b.end);
  }

  return { items, totalMins: Math.max(0, ...items.map((i) => i.end)) };
}

/** Move every item by `mins` (used to line a plan up with a start or ready-by time). */
export function shiftSchedule(schedule: Schedule, mins: number): Schedule {
  return {
    ...schedule,
    items: schedule.items.map((i) => ({ ...i, start: i.start + mins, end: i.end + mins })),
  };
}
