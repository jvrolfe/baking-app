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
    expect(encoded.length).toBeLessThan(20_000); // all 10 recipes
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/); // nothing that breaks a link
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
