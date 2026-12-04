import { describe, expect, it } from "vitest";
import { equipmentForStep, kitForDay } from "./equipment";
import type { ScheduledItem } from "./scheduler";

const kit = (instruction: string) =>
  Object.fromEntries(equipmentForStep(instruction).map(({ equipment, count }) => [equipment.id, count]));

describe("equipmentForStep", () => {
  it("spots named equipment and counts it", () => {
    expect(kit("Line two baking trays")).toEqual({ tray: 2 });
    expect(kit("Line 2–3 baking trays")).toEqual({ tray: 3 });
    expect(kit("Put the rolling sugars in two bowls")).toEqual({ bowl: 2 });
    expect(kit("Pour into clean jars")).toEqual({ jar: 2 });
  });

  it("doesn't mistake cookies per tray or sizes for counts", () => {
    expect(kit("Scoop 45 g balls, 6 per tray")).toEqual({ tray: 1 });
    expect(kit("Pour into a lined 20 cm square tin")).toEqual({ tin: 1 });
  });

  it("keeps stirring in the pan when the step before used one", () => {
    expect(equipmentForStep("Add the cream, then stir in the salt", true)).toEqual([]);
    expect(kit("Add the cream, then stir in the salt")).toEqual({ bowl: 1 });
  });

  it("works out implied equipment", () => {
    expect(kit("Beat the butter and sugar until smooth")).toEqual({ bowl: 1 });
    expect(kit("Melt the sugar, stirring until amber")).toEqual({ pan: 1 }); // a pan, not a bowl
    expect(kit("Roll out gently to 1 cm thick")).toEqual({ "rolling-pin": 1 });
    expect(kit("Pipe S shapes onto the trays")).toEqual({ piping: 1, tray: 2 });
  });

  it("spots a sugar thermometer", () => {
    expect(kit("Cook to 118 °C on a sugar thermometer")).toEqual({ thermometer: 1 });
  });

  it("reads 'a second bowl' as needing two", () => {
    expect(kit("Cocoa dough: mix the same way in a second bowl")).toEqual({ bowl: 2 });
  });
});

function step(bakeIndex: number, label: string, start: number, end: number): ScheduledItem {
  return { key: `${bakeIndex}:${label}`, bakeIndex, recipeName: `Bake ${bakeIndex}`, label, start, end, kind: "active", isPreheat: false };
}

describe("kitForDay", () => {
  it("counts how many are in use at once, versus never washing up", () => {
    const items = [
      step(0, "Beat the butter and sugar", 0, 10), // bowl held 0–10
      step(1, "Whisk the eggs", 10, 15), // bowl held 10–15: bake 0's bowl is free again
      step(2, "Mix the dough", 12, 20), // overlaps bake 1's bowl
    ];
    const bowls = kitForDay(items, [1, 1, 1]).find((l) => l.equipment.id === "bowl")!;
    expect(bowls.needed).toBe(2);
    expect(bowls.withoutWashingUp).toBe(3);
  });

  it("holds equipment from first use to last use within a bake", () => {
    const items = [
      step(0, "Mix the dough", 0, 5),
      step(1, "Beat the butter", 10, 15),
      step(0, "Fold in the chocolate", 20, 22), // bake 0 still has its bowl in use
    ];
    expect(kitForDay(items, [1, 1]).find((l) => l.equipment.id === "bowl")!.needed).toBe(2);
  });

  it("scales trays with the batch, but never past what the oven can use", () => {
    const items = [step(0, "Line one baking tray", 0, 2)];
    expect(kitForDay(items, [2], 2)[0]).toMatchObject({ needed: 2 }); // 1 tray × 2
    expect(kitForDay(items, [5], 2)[0]).toMatchObject({ needed: 2 }); // bakes in rounds instead
    expect(kitForDay(items, [5], 3)[0]).toMatchObject({ needed: 3 });
  });

  it("caps the day at one oven-load baking and one being filled or cooling", () => {
    const items = [0, 1, 2, 3].map((b) => step(b, "Line two baking trays", 0, 60)); // all at once
    const trays = kitForDay(items, [1, 1, 1, 1], 2)[0];
    expect(trays.needed).toBe(4);
    expect(trays.note).toBe("2 in the oven, 2 being filled or cooling");
  });
});
