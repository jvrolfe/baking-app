import { describe, expect, it } from "vitest";
import { STARTER_RECIPES } from "../../data/starterRecipes";
import { withDefaults } from "../bakeday/bakeDayStore";
import { decodeSnapshot, encodeSnapshot, transferLink, type Snapshot } from "./transfer";

const snapshot: Snapshot = {
  version: 1,
  exportedAt: "2026-12-04T15:00:00.000Z",
  recipes: STARTER_RECIPES,
  bakeDay: withDefaults({ choices: [{ recipeId: "starter-shortbread", quantity: 24, evening: false }] }),
};

describe("transfer links", () => {
  it("round-trips everything exactly", async () => {
    const encoded = await encodeSnapshot(snapshot);
    expect(await decodeSnapshot(encoded)).toEqual(snapshot);
  });

  it("stays short enough to send in a message", async () => {
    const encoded = await encodeSnapshot(snapshot);
    expect(encoded.length).toBeLessThan(600); // all 10 recipes: unchanged starters go as just their ids
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/); // nothing that breaks a link
  });

  it("sends changed and your own recipes in full, with short ids that still line up", async () => {
    const [first, second] = STARTER_RECIPES;
    const edited = { ...first, name: "My cornflake cups" };
    const mine = {
      ...second,
      id: "my-own",
      steps: second.steps.map((step, n) => ({ ...step, id: `long-random-step-id-${n}`, after: n === 0 ? [] : [`long-random-step-id-${n - 1}`] })),
      makeAhead: { upToStepId: "long-random-step-id-4" },
    };
    const bakeDay = withDefaults({ choices: [{ recipeId: "my-own", quantity: 25 }], done: ["day:0:long-random-step-id-2"] });
    const decoded = await decodeSnapshot(await encodeSnapshot({ ...snapshot, recipes: [edited, mine], bakeDay }));

    expect(decoded.recipes.map((r) => r.name)).toEqual(["My cornflake cups", "Biscoff fudge"]);
    const mineBack = decoded.recipes[1];
    expect(mineBack.steps.map((s) => s.id)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6"]);
    expect(mineBack.steps[1].after).toEqual(["s1"]);
    expect(mineBack.makeAhead).toEqual({ upToStepId: "s5" });
    expect(decoded.bakeDay.done).toEqual(["day:0:s3"]); // the tick follows its step
  });

  it("still opens links in the old, longer format", async () => {
    // Old links: the whole snapshot as gzipped JSON
    const stream = new Blob([JSON.stringify(snapshot)]).stream().pipeThrough(new CompressionStream("gzip"));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    const old = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(await decodeSnapshot(old)).toEqual(snapshot);
  });

  it("rejects damaged or foreign data with a friendly message", async () => {
    await expect(decodeSnapshot("not-a-real-link")).rejects.toThrow(/damaged/);
  });

  it("points local links at the online app", () => {
    const local = { hostname: "localhost", origin: "http://localhost:5173", pathname: "/" } as Location;
    expect(transferLink("abc", local)).toBe("https://jvrolfe.github.io/baking-app/#/import/abc");
    const online = { hostname: "jvrolfe.github.io", origin: "https://jvrolfe.github.io", pathname: "/baking-app/" } as Location;
    expect(transferLink("abc", online)).toBe("https://jvrolfe.github.io/baking-app/#/import/abc");
  });
});
