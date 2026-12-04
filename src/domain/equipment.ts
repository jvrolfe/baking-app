// A rough kit list for a bake day: which equipment each step uses (read from the
// instruction text), and how many of each you need at the same time once the
// planner has fitted the bakes together.

import type { ScheduledItem } from "./scheduler";

export type Equipment = { id: string; name: string; plural: string; emoji: string };

type Rule = {
  equipment: Equipment;
  /** The word(s) to look for, used for both spotting the item and counting it */
  noun: string;
  /** Other phrases that mean this equipment is used, even without naming it */
  implied?: RegExp;
  /** Phrases that rule it out (e.g. mixing in a saucepan doesn't need a bowl) */
  unless?: RegExp;
  /** Trays scale with the batch: double the cookies, double the trays. */
  scalesWithBatch?: boolean;
};

const RULES: Rule[] = [
  {
    equipment: { id: "bowl", name: "mixing bowl", plural: "mixing bowls", emoji: "🥣" },
    noun: "bowls?",
    implied: /\b(mix|mixed|beat|whisk|cream|fold|combine|stir in|sift)\b/,
    unless: /\b(sauce)?pan\b|heat|melt/,
  },
  {
    equipment: { id: "pan", name: "saucepan", plural: "saucepans", emoji: "🍳" },
    noun: "(?:sauce)?pans?",
    implied: /\bmelt\b|heat gently|brown the butter|until steaming/,
  },
  {
    equipment: { id: "tray", name: "baking tray", plural: "baking trays", emoji: "🍪" },
    noun: "trays?",
    scalesWithBatch: true,
  },
  { equipment: { id: "tin", name: "baking tin", plural: "baking tins", emoji: "🔲" }, noun: "tins?" },
  { equipment: { id: "mould", name: "mould", plural: "moulds", emoji: "⭐" }, noun: "moulds?" },
  {
    equipment: { id: "piping", name: "piping bag", plural: "piping bags", emoji: "🧁" },
    noun: "piping bags?",
    implied: /\bpipe\b/,
  },
  {
    equipment: { id: "rolling-pin", name: "rolling pin", plural: "rolling pins", emoji: "📏" },
    noun: "rolling pins?",
    implied: /\broll (?:out|to)\b|re-roll/,
  },
  {
    equipment: { id: "cutter", name: "cookie cutter", plural: "cookie cutters", emoji: "✂️" },
    noun: "cutters?",
    implied: /cut out|cut into rounds/,
  },
  {
    equipment: { id: "mixer", name: "electric mixer", plural: "electric mixers", emoji: "🌀" },
    noun: "(?:stand |hand )?mixers?|food processors?",
  },
  { equipment: { id: "rack", name: "wire rack", plural: "wire racks", emoji: "🔳" }, noun: "wire racks?" },
  {
    equipment: { id: "thermometer", name: "sugar thermometer", plural: "sugar thermometers", emoji: "🌡️" },
    noun: "(?:sugar )?thermometers?",
  },
  { equipment: { id: "jar", name: "jar", plural: "jars", emoji: "🫙" }, noun: "jars?" },
];

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, second: 2, third: 3,
};

/**
 * How many of a noun a step mentions: "two baking trays" → 2, "2–3 trays" → 3 (plan for the most),
 * "a second bowl" → 2 (the recipe now needs two), "the trays" → 2, "the tray" → 1.
 * Not counted: "6 per tray" (that's cookies) and sizes like "a 20 cm tin".
 */
function countOf(text: string, noun: string): number {
  const numbered = new RegExp(
    `\\b(\\d+|${Object.keys(NUMBER_WORDS).join("|")})(?:\\s*[–-]\\s*(\\d+))?` +
      `(?!\\s*(?:cm|mm|g|kg|ml|min|°|%))` + // a measurement, not a count
      `\\s+(?:(?!per\\b)[a-z-]+\\s+){0,2}?${noun}\\b`,
  ).exec(text);
  if (numbered) {
    const [, first, upper] = numbered;
    return Number(upper ?? NUMBER_WORDS[first] ?? first);
  }
  const plural = new RegExp(`\\b${noun}\\b`).exec(text)?.[0].endsWith("s");
  return plural ? 2 : 1;
}

/**
 * The equipment one step uses, with counts.
 * `afterPan`: the step before used a saucepan, so stirring or whisking without naming
 * a bowl is still happening in the pan ("stir in the salt" in a caramel).
 */
export function equipmentForStep(instruction: string, afterPan = false): { equipment: Equipment; count: number }[] {
  const text = instruction.toLowerCase();
  const found: { equipment: Equipment; count: number }[] = [];
  for (const rule of RULES) {
    const named = new RegExp(`\\b${rule.noun}\\b`).test(text);
    const stillInPan = afterPan && rule.equipment.id === "bowl";
    const implied = !named && !stillInPan && rule.implied?.test(text) && !rule.unless?.test(text);
    if (named || implied) found.push({ equipment: rule.equipment, count: named ? countOf(text, rule.noun) : 1 });
  }
  return found;
}

/**
 * How many trays a bake needs in total at its batch size: the most any step mentions,
 * scaled up with the batch. 0 if it doesn't use trays (e.g. baked in a tin or moulds).
 */
export function traysForBake(instructions: string[], batchFactor: number): number {
  const most = Math.max(
    0,
    ...instructions.flatMap((text) => equipmentForStep(text).filter((u) => u.equipment.id === "tray").map((u) => u.count)),
  );
  return Math.ceil(most * batchFactor);
}

export type KitLine = {
  equipment: Equipment;
  /** Most in use at once, if you wash up as you go */
  needed: number;
  /** What you'd need if nothing gets washed up and reused during the day */
  withoutWashingUp: number;
  recipes: string[];
  /** Extra explanation shown under the line */
  note?: string;
};

/**
 * The kit list for a planned day. Each bake holds a piece of equipment from the first step
 * that uses it to the end of the last step that uses it (dough sits in its bowl, cookies cool
 * on their tray). `batchFactors[bakeIndex]` is how much each bake was scaled, for trays.
 *
 * Trays are limited by the oven: a bake never needs more than `ovenTrays` (bigger batches
 * bake in rounds and reuse them), and the whole day never needs more than twice that,
 * one lot in the oven and one lot being filled or cooling.
 */
export function kitForDay(items: ScheduledItem[], batchFactors: number[], ovenTrays = 2): KitLine[] {
  type Hold = { equipmentId: string; recipeName: string; start: number; end: number; count: number };
  const holds = new Map<string, Hold>(); // key: bake + equipment
  const equipmentById = new Map(RULES.map((r) => [r.equipment.id, r]));

  const usedPanLast = new Map<number, boolean>(); // per bake: did its previous step use a pan?
  const inOrder = [...items].sort((a, b) => a.start - b.start);
  for (const item of inOrder) {
    if (item.isPreheat) continue;
    const used = equipmentForStep(item.label, usedPanLast.get(item.bakeIndex));
    usedPanLast.set(item.bakeIndex, used.some((u) => u.equipment.id === "pan"));
    for (const { equipment, count } of used) {
      const rule = equipmentById.get(equipment.id)!;
      const scaled = rule.scalesWithBatch
        ? Math.min(Math.ceil(count * (batchFactors[item.bakeIndex] ?? 1)), ovenTrays)
        : count;
      const key = `${item.bakeIndex}:${equipment.id}`;
      const hold = holds.get(key);
      if (!hold) {
        holds.set(key, { equipmentId: equipment.id, recipeName: item.recipeName, start: item.start, end: item.end, count: scaled });
      } else {
        hold.start = Math.min(hold.start, item.start);
        hold.end = Math.max(hold.end, item.end);
        hold.count = Math.max(hold.count, scaled);
      }
    }
  }

  const lines: KitLine[] = [];
  for (const rule of RULES) {
    const mine = [...holds.values()].filter((h) => h.equipmentId === rule.equipment.id);
    if (mine.length === 0) continue;
    // The busiest moment is always the start of some hold, so only those need checking.
    const needed = Math.max(
      ...mine.map((at) => mine.filter((h) => h.start <= at.start && at.start < h.end).reduce((n, h) => n + h.count, 0)),
    );
    const recipes = [...new Set(mine.map((h) => h.recipeName))];
    if (rule.scalesWithBatch) {
      // Trays: capped by what the oven can use. They're reused, not washed, so no second number.
      const trays = Math.min(needed, ovenTrays * 2);
      const note =
        trays === ovenTrays * 2 ? `${ovenTrays} in the oven, ${ovenTrays} being filled or cooling` : undefined;
      lines.push({ equipment: rule.equipment, needed: trays, withoutWashingUp: trays, recipes, note });
      continue;
    }
    lines.push({
      equipment: rule.equipment,
      needed,
      withoutWashingUp: mine.reduce((n, h) => n + h.count, 0),
      recipes,
    });
  }
  return lines;
}
