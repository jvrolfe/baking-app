import { describe, expect, it } from "vitest";
import { planWithEvening, splitForEvening } from "./makeAhead";
import type { Recipe, Step } from "./types";

type StepSpec = [instruction: string, mins: number, kind: "active" | "passive", after?: number[]];
function recipe(name: string, specs: StepSpec[], makeAheadStep?: number): Recipe {
  const steps: Step[] = specs.map(([instruction, durationMins, kind, after], i) => ({
    id: `s${i + 1}`,
    instruction,
    durationMins,
    kind,
    after: after ? after.map((n) => `s${n}`) : i === 0 ? [] : [`s${i}`],
  }));
  return {
    id: name,
    name,
    yield: { quantity: 1, label: "batch" },
    ingredients: [],
    steps,
    tags: [],
    ...(makeAheadStep && { makeAhead: { upToStepId: `s${makeAheadStep}` } }),
  };
}

const gingerbread = recipe(
  "Gingerbread",
  [
    ["Make dough", 10, "active"],
    ["Chill", 120, "passive"],
    ["Line trays", 3, "active", []], // doesn't depend on the dough
    ["Cut out", 15, "active", [2, 3]],
  ],
  2,
);

describe("splitForEvening", () => {
  it("puts the make-ahead step and what it waits for in the evening, the rest on the day", () => {
    const { evening, day } = splitForEvening(gingerbread);
    expect(evening?.steps.map((s) => s.instruction)).toEqual(["Make dough", "Chill"]);
    expect(day?.steps.map((s) => s.instruction)).toEqual(["Line trays", "Cut out"]);
    // The chill is done by morning, so cutting out only waits for lining the trays.
    expect(day?.steps[1].after).toEqual(["s3"]);
  });

  it("leaves nothing for the day when the whole recipe is made ahead", () => {
    const caramel = recipe("Caramel", [["Cook", 10, "active"], ["Cool", 60, "passive"]], 2);
    expect(splitForEvening(caramel).day).toBeNull();
  });

  it("does it all on the day when there's no make-ahead step", () => {
    const shortbread = recipe("Shortbread", [["Mix", 5, "active"]]);
    expect(splitForEvening(shortbread)).toEqual({ evening: null, day: shortbread });
  });
});

describe("planWithEvening", () => {
  const fudge = recipe("Fudge", [["Melt", 11, "active"], ["Chill", 240, "passive"], ["Cut", 5, "active"]], 2);
  const cookies = recipe("Cookies", [["Mix", 10, "active"], ["Bake", 12, "passive"]]);

  it("plans an evening and a day, with overnight steps not keeping you up", () => {
    const plan = planWithEvening(
      [
        { recipe: fudge, targetQuantity: 1, evening: true },
        { recipe: cookies, targetQuantity: 1, evening: false },
      ],
      { preheatMins: 15 },
    );
    expect(plan.evening?.schedule.items.map((i) => i.label)).toEqual(["Melt", "Chill"]);
    expect(plan.evening?.overnight.has("0:s2")).toBe(true);
    expect(plan.evening?.doneBy).toBe(11); // bed after melting, not after the 4 h chill
    expect(plan.day.schedule.items.map((i) => i.label).sort()).toEqual(["Bake", "Cut", "Mix"]);
    expect(plan.day.origin).toEqual([0, 1]); // lane 0 is the fudge, lane 1 the cookies
  });

  it("bakes a recipe with no make-ahead step entirely in the evening when asked", () => {
    const plan = planWithEvening(
      [
        { recipe: cookies, targetQuantity: 1, evening: true },
        { recipe: fudge, targetQuantity: 1, evening: false },
      ],
      { preheatMins: 0 },
    );
    expect(plan.evening?.schedule.items.map((i) => i.label)).toEqual(["Mix", "Bake"]);
    expect(plan.day.origin).toEqual([1]); // only the fudge is left for the day
  });

  it("has no evening when nothing starts early", () => {
    const plan = planWithEvening([{ recipe: fudge, targetQuantity: 1, evening: false }], { preheatMins: 15 });
    expect(plan.evening).toBeNull();
    expect(plan.day.schedule.items).toHaveLength(3);
  });
});
