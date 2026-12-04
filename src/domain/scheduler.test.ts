import { describe, expect, it } from "vitest";
import { planBakes, shiftSchedule, type Schedule } from "./scheduler";
import type { Recipe, Step } from "./types";

// Shorthand for test recipes: each step runs after the previous one unless `after` is given.
type StepSpec = [instruction: string, mins: number, kind: "active" | "passive", oven?: number, after?: number[]];
function recipe(name: string, specs: StepSpec[]): Recipe {
  const steps: Step[] = specs.map(([instruction, durationMins, kind, ovenTempC, after], i) => ({
    id: `s${i + 1}`,
    instruction,
    durationMins,
    kind,
    ...(ovenTempC !== undefined && { ovenTempC }),
    after: after ? after.map((n) => `s${n}`) : i === 0 ? [] : [`s${i}`],
  }));
  return { id: name, name, yield: { quantity: 1, label: "batch" }, ingredients: [], steps, tags: [] };
}

const options = { preheatMins: 15 };
/** Each recipe at its own yield, i.e. unscaled */
const asIs = (recipes: Recipe[]) => recipes.map((recipe) => ({ recipe, targetQuantity: recipe.yield.quantity }));
const find = (s: Schedule, recipeName: string, label: string) =>
  s.items.find((i) => i.recipeName === recipeName && i.label === label)!;

/** Checks every rule holds, whatever the exact times are. */
function expectValid(schedule: Schedule, recipes: Recipe[]) {
  const real = schedule.items.filter((i) => !i.isPreheat);
  // Dependencies: each step starts after the steps it depends on have ended
  recipes.forEach((r, bakeIndex) =>
    r.steps.forEach((step) => {
      const item = real.find((i) => i.key === `${bakeIndex}:${step.id}`)!;
      for (const dep of step.after) {
        expect(item.start).toBeGreaterThanOrEqual(real.find((i) => i.key === `${bakeIndex}:${dep}`)!.end);
      }
    }),
  );
  // One pair of hands; one oven temperature at a time; preheats never share the oven
  const items = schedule.items;
  for (const a of items)
    for (const b of items) {
      if (a === b || !(a.start < b.end && b.start < a.end)) continue;
      expect(a.kind === "active" && b.kind === "active").toBe(false);
      if (a.ovenTempC !== undefined && b.ovenTempC !== undefined) {
        expect(a.ovenTempC).toBe(b.ovenTempC);
        expect(a.isPreheat || b.isPreheat).toBe(false);
      }
    }
}

describe("planBakes", () => {
  it("runs a single recipe's steps back to back", () => {
    const r = recipe("Fudge", [
      ["Melt", 10, "active"],
      ["Chill", 240, "passive"],
      ["Cut", 5, "active"],
    ]);
    const s = planBakes(asIs([r]), options);
    expect(s.items.map((i) => [i.label, i.start, i.end])).toEqual([
      ["Melt", 0, 10],
      ["Chill", 10, 250],
      ["Cut", 250, 255],
    ]);
    expect(s.totalMins).toBe(255);
  });

  it("never has two hands-on steps at once", () => {
    const a = recipe("A", [["Mix A", 10, "active"]]);
    const b = recipe("B", [["Mix B", 10, "active"]]);
    const s = planBakes(asIs([a, b]), options);
    expect(s.totalMins).toBe(20);
    expectValid(s, [a, b]);
  });

  it("does hands-on work for one bake while another chills", () => {
    const a = recipe("A", [
      ["Mix A", 10, "active"],
      ["Chill A", 30, "passive"],
      ["Shape A", 5, "active"],
    ]);
    const b = recipe("B", [["Mix B", 20, "active"]]);
    const s = planBakes(asIs([a, b]), options);
    expect(find(s, "B", "Mix B").start).toBe(10); // during A's chill
    expect(s.totalMins).toBe(45);
    expectValid(s, [a, b]);
  });

  it("preheats before the first bake", () => {
    const r = recipe("Cookies", [
      ["Mix", 5, "active"],
      ["Bake", 12, "passive", 180],
    ]);
    const s = planBakes(asIs([r]), options);
    const preheat = s.items.find((i) => i.isPreheat)!;
    expect([preheat.start, preheat.end, preheat.ovenTempC]).toEqual([0, 15, 180]); // overlaps the mixing
    expect(find(s, "Cookies", "Bake").start).toBe(15);
  });

  it("lets bakes at the same temperature share the oven", () => {
    const a = recipe("A", [["Bake A", 12, "passive", 180]]);
    const b = recipe("B", [["Bake B", 10, "passive", 180]]);
    const s = planBakes(asIs([a, b]), options);
    expect(s.items.filter((i) => i.isPreheat)).toHaveLength(1);
    expect(find(s, "A", "Bake A").start).toBe(15);
    expect(find(s, "B", "Bake B").start).toBe(15);
    expectValid(s, [a, b]);
  });

  it("keeps different temperatures apart and preheats in between", () => {
    const a = recipe("A", [["Bake A", 12, "passive", 180]]);
    const b = recipe("B", [["Bake B", 15, "passive", 165]]);
    const s = planBakes(asIs([a, b]), options);
    expect(s.items.filter((i) => i.isPreheat)).toHaveLength(2);
    expectValid(s, [a, b]);
    expect(s.totalMins).toBe(15 + 12 + 15 + 15); // preheat, bake, re-preheat, bake
  });

  it("doesn't preheat again when the oven is still at the right temperature", () => {
    const a = recipe("A", [
      ["Bake A1", 10, "passive", 180],
      ["Shape A2", 10, "active"],
      ["Bake A2", 10, "passive", 180],
    ]);
    const s = planBakes(asIs([a]), options);
    expect(s.items.filter((i) => i.isPreheat)).toHaveLength(1);
  });

  it("respects steps that can run side by side within a recipe", () => {
    const r = recipe("Stars", [
      ["Make dough", 10, "active"],
      ["Bake", 10, "passive", 180],
      ["Melt chocolate", 5, "active", undefined, [1]], // only needs the dough done
      ["Assemble", 10, "active", undefined, [2, 3]],
    ]);
    const s = planBakes(asIs([r]), options);
    expectValid(s, [r]);
    expect(find(s, "Stars", "Melt chocolate").start).toBe(10); // while it bakes (or preheats)
  });

  it("handles a realistic three-bake day without breaking any rule", () => {
    const fudge = recipe("Fudge", [
      ["Melt", 11, "active"],
      ["Pour and top", 5, "active"],
      ["Chill", 240, "passive"],
      ["Cut", 5, "active"],
    ]);
    const crinkles = recipe("Crinkles", [
      ["Mix", 8, "active"],
      ["Chill dough", 120, "passive"],
      ["Roll", 12, "active"],
      ["Bake", 14, "passive", 180],
      ["Cool", 20, "passive"],
    ]);
    const ginger = recipe("Gingerbread", [
      ["Dough", 11, "active"],
      ["Roll out", 8, "active"],
      ["Chill", 120, "passive"],
      ["Cut", 15, "active"],
      ["Freeze", 15, "passive"],
      ["Bake", 14, "passive", 165],
      ["Cool", 30, "passive"],
    ]);
    const all = [fudge, crinkles, ginger];
    const s = planBakes(asIs(all), options);
    expectValid(s, all);
    // Much quicker than doing them one after another
    expect(s.totalMins).toBeLessThan(261 + 174 + 213);
  });
});

describe("planBakes with bigger batches", () => {
  it("takes longer for a double batch, but nowhere near twice as long", () => {
    const r = recipe("Cookies", [
      ["Mix", 10, "active"],
      ["Chill", 60, "passive"],
      ["Bake", 12, "passive", 180],
    ]);
    const single = planBakes(asIs([r]), options);
    const double = planBakes([{ recipe: r, targetQuantity: 2 }], options); // yield is 1 batch
    expect(find(double, "Cookies", "Mix").end).toBe(12); // 10 min × 2^0.3 ≈ 12
    expect(double.totalMins).toBeGreaterThan(single.totalMins);
    expect(double.totalMins).toBeLessThan(single.totalMins * 1.5);
  });
});

describe("planBakes with a small oven", () => {
  it("only shares the oven when the trays fit", () => {
    const a = recipe("A", [["Line two baking trays", 2, "active"], ["Bake A", 12, "passive", 180]]);
    const b = recipe("B", [["Line two baking trays", 2, "active"], ["Bake B", 12, "passive", 180]]);
    const s = planBakes(asIs([a, b]), { preheatMins: 15, ovenTrays: 2 });
    const bakeA = find(s, "A", "Bake A");
    const bakeB = find(s, "B", "Bake B");
    expect(bakeA.end <= bakeB.start || bakeB.end <= bakeA.start).toBe(true); // one after the other

    const roomy = planBakes(asIs([a, b]), { preheatMins: 15, ovenTrays: 4 });
    expect(find(roomy, "A", "Bake A").start).toBe(find(roomy, "B", "Bake B").start); // together
  });

  it("bakes a batch that needs more trays than fit in rounds", () => {
    const r = recipe("Cookies", [["Line a tray", 2, "active"], ["Bake", 10, "passive", 180]]);
    // yield is 1 batch; 5 batches = 5 trays, oven fits 2 → 3 rounds of 10 min
    const s = planBakes([{ recipe: r, targetQuantity: 5 }], { preheatMins: 15, ovenTrays: 2 });
    const bake = s.items.find((i) => i.recipeName === "Cookies" && i.ovenTempC !== undefined && !i.isPreheat)!;
    expect(bake.end - bake.start).toBe(30);
    expect(bake.label).toBe("Bake (3 rounds)");
  });
});

describe("shiftSchedule", () => {
  it("moves every item by the same amount", () => {
    const s = planBakes(asIs([recipe("A", [["Mix", 10, "active"]])]), options);
    expect(shiftSchedule(s, 600).items[0]).toMatchObject({ start: 600, end: 610 });
  });
});
