# Baking App: notes for Claude

The full spec is in [SPEC.md](SPEC.md). Read it before starting a feature.

- Stack: TypeScript + Vite + React, Vitest. Recipes are stored in IndexedDB in the browser.
- Keep the pure logic (units, scaling, merging, scheduler) in `src/domain/`. It has no React or storage imports and is fully unit tested.
- Metric plus spoons only (g, kg, ml, l, tsp, tbsp, °C). tsp/tbsp are kept as written, never converted to ml. Convert imperial/US units on entry and never display them.
- UK spelling in code, comments and UI text.
- Build one feature at a time, in the spec's order, and commit after each working feature.
- Jesse is new to TypeScript/React, so comment anything non-obvious.
