// Copying everything (recipes + bake day) from one device to another as a link.
// The data is squashed and written into the link itself, so no server or account is
// needed: open the link on the other device and it imports.
//
// Keeping the link short:
// - Starter recipes that haven't been changed are sent as just their id: every copy of
//   the app has them built in.
// - Long random ids inside your own recipes become short ones ("s1", "i2").
// - "deflate-raw" compression (gzip without its header and checksum).

import { STARTER_RECIPES } from "../../data/starterRecipes";
import type { Recipe } from "../../domain/types";
import { withDefaults, type BakeDayState } from "../bakeday/bakeDayStore";

export type Snapshot = {
  version: 1;
  exportedAt: string; // ISO date-time
  recipes: Recipe[];
  bakeDay: BakeDayState;
};

/** Where the app lives online. Links made on the local dev server point here instead. */
export const HOSTED_URL = "https://jvrolfe.github.io/baking-app/";

/** What actually goes in the link (version 2). Short keys, as every character counts. */
type Packed = {
  v: 2;
  /** exportedAt */
  t: string;
  /** Ids of unchanged starter recipes */
  s: string[];
  /** Every other recipe, in full (with short ids) */
  r: Recipe[];
  /** The bake day */
  b: BakeDayState;
};

// --- compression + base64url helpers -----------------------------------------
// CompressionStream is built into modern browsers (and Node). base64url is base64 with
// "-" and "_" instead of "+" and "/", so it's safe inside a link.

async function compress(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function decompress(bytes: Uint8Array): Promise<string> {
  // Links from before 4 Dec 2026 used gzip, which always starts with the bytes 1f 8b.
  const format = bytes[0] === 0x1f && bytes[1] === 0x8b ? "gzip" : "deflate-raw";
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream(format));
  return new Response(stream).text();
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

// -----------------------------------------------------------------------------

/** JSON with keys sorted, so two recipes compare equal however their keys were ordered. */
const canonical = (value: unknown) =>
  JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

/**
 * Swap a recipe's long step and ingredient ids for "s1", "i1"… Step ids are referred to by
 * other steps (`after`), the make-ahead setting and the planner's ticks, so those are
 * updated too, via `stepIds` (old → new), which this fills in.
 */
function withShortIds(recipe: Recipe, stepIds: Map<string, string>): Recipe {
  recipe.steps.forEach((step, n) => stepIds.set(step.id, `s${n + 1}`));
  const short = (id: string) => stepIds.get(id) ?? id;
  return {
    ...recipe,
    ingredients: recipe.ingredients.map((ingredient, n) => ({ ...ingredient, id: `i${n + 1}` })),
    steps: recipe.steps.map((step) => ({ ...step, id: short(step.id), after: step.after.map(short) })),
    ...(recipe.makeAhead && { makeAhead: { upToStepId: short(recipe.makeAhead.upToStepId) } }),
  };
}

/** Pack a snapshot into a short string for a link. */
export async function encodeSnapshot(snapshot: Snapshot, starters: Recipe[] = STARTER_RECIPES): Promise<string> {
  const starterJson = new Map(starters.map((r) => [r.id, canonical(r)]));
  const unchanged = snapshot.recipes.filter((r) => starterJson.get(r.id) === canonical(r));
  const stepIds = new Map<string, string>();
  const others = snapshot.recipes.filter((r) => !unchanged.includes(r)).map((r) => withShortIds(r, stepIds));
  // Planner ticks end in a step id ("day:0:<step id>"): point them at the new short ids.
  const done = snapshot.bakeDay.done.map((key) => {
    const at = key.lastIndexOf(":") + 1;
    return key.slice(0, at) + (stepIds.get(key.slice(at)) ?? key.slice(at));
  });
  const packed: Packed = {
    v: 2,
    t: snapshot.exportedAt,
    s: unchanged.map((r) => r.id),
    r: others,
    b: { ...snapshot.bakeDay, done },
  };
  return toBase64Url(await compress(JSON.stringify(packed)));
}

/** Unpack a link's data. Throws a friendly error if it's damaged or not ours. */
export async function decodeSnapshot(data: string, starters: Recipe[] = STARTER_RECIPES): Promise<Snapshot> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await decompress(fromBase64Url(data)));
  } catch {
    throw new Error("This link looks damaged. Try copying it again in full.");
  }
  const notOurs = new Error("This link isn't a Baking App transfer link.");

  // Version 2: the short format
  const p = parsed as Partial<Packed>;
  if (p?.v === 2) {
    if (!Array.isArray(p.s) || !Array.isArray(p.r) || typeof p.b !== "object") throw notOurs;
    const fromStarters = p.s.flatMap((id) => starters.filter((r) => r.id === id));
    return { version: 1, exportedAt: p.t ?? "", recipes: [...fromStarters, ...p.r], bakeDay: withDefaults(p.b) };
  }

  // Version 1: everything in full (links made before 4 Dec 2026)
  const s = parsed as Partial<Snapshot>;
  if (s?.version !== 1 || !Array.isArray(s.recipes) || typeof s.bakeDay !== "object") throw notOurs;
  return { version: 1, exportedAt: s.exportedAt ?? "", recipes: s.recipes, bakeDay: withDefaults(s.bakeDay) };
}

/**
 * The full link for a snapshot. Uses this app's own address, except on the local dev
 * server (localhost or a 192.168… address), where it uses the online address so the
 * link also works away from home.
 */
export function transferLink(encoded: string, here: Location = window.location): string {
  const isLocal = /^(localhost|127\.|192\.168\.|10\.)/.test(here.hostname);
  const base = isLocal ? HOSTED_URL : `${here.origin}${here.pathname}`;
  return `${base}#/import/${encoded}`;
}
