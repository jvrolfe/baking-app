# Baking App

A personal baking app for storing recipes, scaling them, building shopping lists, and planning a day of baking several things at once.

## Core features (v1)

### Recipe store
Add, edit, view and delete recipes.

- Each recipe has: name, yield (e.g. "24 cookies", "1 loaf"), ingredients, steps, optional notes/tags.
- Ingredients: quantity, unit, item name (e.g. 250 g plain flour).
- Steps: instruction text, duration in minutes, and whether it is active (hands-on: mixing, shaping) or passive (proving, chilling, baking). Baking steps also record oven temperature.

### Scaling
Choose how many you want to make (e.g. 36 cookies instead of 24) and every ingredient scales.

- Round sensibly: eggs to whole or half numbers, small amounts to practical ml values (e.g. 2.5 ml).

### Shopping list
Pick one or more recipes with target quantities and generate a combined list.

- Merge the same ingredient across recipes (flour from three recipes = one line).
- Add quantities together in metric units, showing kg/l once totals pass 1000 g/ml.
- Tick items off while shopping.

### Day planner
Pick several bakes for one day and get a timed schedule.

- Work backwards from an "everything ready by" time, or forwards from a start time.
- Only one active task at a time (one pair of hands), but passive steps can overlap (chill dough while mixing the next thing).
- Avoid oven clashes: one oven, one temperature at a time.
- Show the result as a clear timeline with clock times.

## Build order

Build and test one feature at a time, in the order above. The day planner is the hardest part, so do it last.

## Conventions

- Always metric, plus spoons. Use only g, kg, ml, l, tsp, tbsp and °C everywhere: storage, display, scaling, shopping lists and the planner.
- Never use or show cups, oz, lb, fl oz, sticks or °F.
- If a recipe is entered with imperial or US units, convert it to metric on entry and store only the metric values.
- Teaspoons and tablespoons are kept as tsp/tbsp, not converted to ml (changed 4 Dec 2026). Scaling rounds to ¼ tsp / ½ tbsp; the shopping list adds tsp and tbsp of the same item together.
- Countable items (eggs, vanilla pods) stay as whole counts.
- UK spelling.
- Unit tests for scaling, unit conversion, list merging and the scheduler.
- Keep components small and readable.
- Commit after each working feature.

## Decisions (4 Dec 2026)

- **Cups and other US volumes:** dry ingredients (flour, sugar, cocoa, etc.) convert to grams using a density table; liquids convert to ml.
- **Quantity-less ingredients are allowed** ("a pinch of salt", "salt to taste"). They show on shopping lists but are never scaled or added up.
- **Preheating:** the planner adds an oven preheat (default 15 min) before baking steps whenever the oven is cold or at a different temperature.
- **Sharing the oven:** bakes at the same temperature can share the oven at the same time. Different temperatures can't overlap.
- **Step times scale with batch size, but not linearly:** time × factor^exponent. Each step is "same time" (0), "a bit longer" (0.3, the default: a double batch ≈ +23%) or "a lot longer" for per-item work like scooping or piping (0.7: double ≈ +62%).
- **Butter is always salted butter:** any plain butter (unsalted, soft, cubed…) goes on the shopping list as salted butter. Standing swaps like this live in `ALWAYS_BUY_AS` in `src/domain/shopping.ts`.
- **Evening before:** a recipe can name a step it can get up to the night before (that step plus everything it waits for). On the Bake day page those recipes get a 🌙 toggle; the planner then plans a short evening session (long final chills are "leave overnight", not counted towards bedtime) and a day that carries on from there.
- **Step order:** steps don't have to run in sequence. Each step lists the steps that must finish before it can start. By default a new step comes after the previous one, so simple recipes need no extra input.

## Data model

```ts
type Recipe = {
  id: string;
  name: string;
  yield: { quantity: number; label: string }; // { quantity: 24, label: "cookies" }
  ingredients: Ingredient[];
  steps: Step[];
  notes?: string;
  tags: string[];
};

type Ingredient = {
  id: string;
  item: string;           // "plain flour"
  amount: Amount | null;  // null = quantity-less ("a pinch", "to taste")
  note?: string;          // free text, e.g. "a pinch", "softened"
};

type Amount = { quantity: number; unit: "g" | "ml" | "tsp" | "tbsp" | "count" }; // kg/l are display-only

type Step = {
  id: string;
  instruction: string;
  durationMins: number;
  kind: "active" | "passive";
  ovenTempC?: number;     // set = this step uses the oven
  after: string[];        // ids of steps that must finish first; [] = can start straight away
};
```

## Tech

- Platform: web app (phone-friendly, installable, works offline). TypeScript + Vite + React, Vitest for tests.
- Recipes stored locally in the browser (IndexedDB) to start; sync/accounts can come later.
