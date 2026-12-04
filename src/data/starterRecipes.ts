// Jesse's recipes from the "Baking recipes" doc (4 Dec 2026, chewy caramels added later that day),
// ready to load into the app.
// Changes from the doc, so the planner works well:
// - Brown butter cookies use semi-sweet chocolate for both the dough and the tops.
// - All butter is salted butter (Jesse always uses salted).
// - Spoon measures are kept as tsp/tbsp, as in the original recipes.
// - "Preheat the oven" steps are removed: the planner adds preheats itself. Where that step also
//   lined trays, lining is kept as a short hands-on step.
// - Time ranges use the middle (13–15 min → 14); "minimum" chill times use the minimum.
// - Ids are fixed, so loading again updates these recipes instead of duplicating them.

import type { Ingredient, Recipe, Step, Unit } from "../domain/types";

// [quantity, unit, item, note?]; quantity null = quantity-less ("to taste")
type I = [number | null, Unit | null, string, string?];
// [instruction, mins, kind, ovenTempC?, after (1-based step numbers)?]
// kind: "a" hands-on, "a+" hands-on done per item (scooping, piping: takes a lot longer
// for bigger batches), "p" waiting. Without `after`, a step follows the one before it.
type S = [string, number, "a" | "a+" | "p", number?, number[]?];

function build(
  slug: string,
  name: string,
  yieldQuantity: number,
  yieldLabel: string,
  tags: string[],
  ingredients: I[],
  steps: S[],
  notes?: string,
  /** Step number (1-based) the recipe can get up to the evening before */
  makeAheadStep?: number,
): Recipe {
  const id = `starter-${slug}`;
  return {
    id,
    name,
    yield: { quantity: yieldQuantity, label: yieldLabel },
    tags,
    notes,
    ...(makeAheadStep && { makeAhead: { upToStepId: `${id}-s${makeAheadStep}` } }),
    ingredients: ingredients.map(
      ([quantity, unit, item, note], i): Ingredient => ({
        id: `${id}-i${i + 1}`,
        item,
        amount: quantity === null || unit === null ? null : { quantity, unit },
        ...(note && { note }),
      }),
    ),
    steps: steps.map(
      ([instruction, durationMins, kind, ovenTempC, after], i): Step => ({
        id: `${id}-s${i + 1}`,
        instruction,
        durationMins,
        kind: kind === "p" ? "passive" : "active",
        timeScaling: kind === "a+" ? "lot" : "little",
        ...(ovenTempC !== undefined && { ovenTempC }),
        after: (after ?? (i === 0 ? [] : [i])).map((n) => `${id}-s${n}`),
      }),
    ),
  };
}

export const STARTER_RECIPES: Recipe[] = [
  build(
    "cornflake-cups", "Caramel cornflake cups", 16, "cups", ["cups", "cornflakes", "chocolate", "no-bake"],
    [
      [200, "g", "sugar"],
      [85, "g", "salted butter"],
      [170, "g", "double cream", "120 g for the caramel, 50 g for the ganache"],
      [null, null, "salt", "to taste"],
      [null, null, "vanilla extract", "to taste"],
      [250, "g", "cornflakes"],
      [100, "g", "dark chocolate", "chopped"],
    ],
    [
      ["Melt the sugar over a medium heat without stirring (swirl the pan) until deep amber", 8, "a"],
      ["Whisk in the butter, then slowly pour in 120 g cream (it bubbles a lot) and whisk until smooth", 3, "a"],
      ["Off the heat, add salt and vanilla and let it cool slightly", 5, "p"],
      ["Line a mini muffin tin with paper cases", 3, "a", undefined, []],
      ["Pour the warm caramel over the cornflakes in a big bowl and fold until coated", 3, "a", undefined, [3]],
      ["Spoon into the cases, press down and make a well in each with the back of a spoon", 10, "a+", undefined, [4, 5]],
      ["Chill the tin", 15, "p"],
      ["Heat 50 g cream until steaming, pour over the chocolate, wait 1 min, stir smooth", 5, "a", undefined, [6]],
      ["Spoon the ganache over each cup", 5, "a+", undefined, [7, 8]],
      ["Chill until set", 30, "p"],
    ],
    "Serve straight from the fridge. Step times are estimates.",
  ),
  build(
    "biscoff-fudge", "Biscoff fudge", 25, "squares", ["fudge", "biscoff", "no-bake"],
    [
      [400, "g", "white chocolate"],
      [397, "g", "condensed milk", "1 tin"],
      [100, "g", "Biscoff spread"],
      [null, null, "Biscoff biscuits", "for the top"],
    ],
    [
      ["Put the white chocolate, condensed milk and Biscoff spread in a saucepan", 1, "a"],
      ["Heat gently, stirring all the time, until melted and combined", 10, "a"],
      ["Pour into a lined 20 cm square tin", 2, "a"],
      ["Crush Biscoff biscuits over the top", 3, "a"],
      ["Chill until set (ideally overnight)", 240, "p"],
      ["Cut into squares", 5, "a+"],
    ],
    "Yield and most step times are estimates.",
    5, // evening before: everything up to the overnight chill
  ),
  build(
    "mini-star-cookies", "Mini star cookies", 30, "mini stars", ["cookies", "chocolate", "christmas"],
    [
      [100, "g", "salted butter", "soft"],
      [140, "g", "light brown sugar", "or vergeoise"],
      [1, "count", "egg"],
      [1, "tsp", "vanilla extract"],
      [215, "g", "plain flour"],
      [5.5, "g", "baking powder"],
      [170, "g", "chocolate chips"],
      [300, "g", "milk chocolate", "for the shells"],
    ],
    [
      ["Beat the soft butter and sugar together", 5, "a"],
      ["Add the egg and vanilla and mix", 2, "a"],
      ["Add the flour and baking powder, mix, then stir in the chocolate chips", 3, "a"],
      ["Fill the mini star moulds with cookie dough", 10, "a+"],
      ["Bake", 10, "p", 180],
      ["Melt the milk chocolate", 5, "a", undefined, [4]],
      ["Turn the cookies out and wash the moulds", 5, "a+", undefined, [5]],
      ["Fill the moulds with melted chocolate and gently press a cookie onto each", 10, "a+", undefined, [6, 7]],
      ["Chill until the chocolate shell is hard", 60, "p"],
      ["Turn out of the moulds and serve", 5, "a+"],
    ],
    "Best enjoyed in front of a good Christmas film. Yield and most times are estimates.",
  ),
  build(
    "salted-caramel", "Salted caramel", 450, "ml", ["caramel", "sauce", "gifts", "christmas"],
    [
      [200, "g", "caster sugar"],
      [90, "g", "salted butter", "cubed"],
      [200, "ml", "double cream"],
      [null, null, "sea salt", "a good pinch"],
    ],
    [
      ["Melt the sugar over a medium heat, stirring constantly, until amber", 5, "a"],
      ["Off the heat, stir in the butter (stand back, it bubbles)", 1, "a"],
      ["Slowly add the cream, stirring until smooth, then stir in the salt", 2, "a"],
      ["Let it cool a little", 10, "p"],
      ["Pour into clean jars", 2, "a+"],
    ],
    "Keeps about 2 weeks in the fridge. Lovely as a gift in small jars.",
    5, // evening before: all of it
  ),
  build(
    "crinkle-cookies", "Fudgy chocolate crinkle cookies", 8, "cookies", ["cookies", "chocolate", "brownie"],
    [
      [150, "g", "granulated sugar", "100 g for the dough, 50 g for rolling"],
      [50, "g", "light brown sugar"],
      [60, "g", "vegetable oil"],
      [2, "count", "eggs"],
      [1, "tsp", "vanilla extract"],
      [120, "g", "plain flour"],
      [45, "g", "cocoa powder"],
      [1.5, "tsp", "baking powder"],
      [0.25, "tsp", "salt"],
      [50, "g", "icing sugar", "for rolling"],
    ],
    [
      ["Mix the sugars with the oil, then whisk in the eggs and vanilla", 5, "a"],
      ["Fold in the flour, cocoa, baking powder and salt until just combined", 3, "a"],
      ["Chill the dough", 120, "p"],
      ["Line a baking tray and put the rolling sugars in two bowls", 3, "a", undefined, [2]],
      ["Scoop 60 g balls, roll in granulated then icing sugar", 10, "a+", undefined, [3, 4]],
      ["Place on the tray, 5 cm apart", 2, "a+"],
      ["Bake", 14, "p", 180],
      ["Leave on the tray to cool and set", 20, "p"],
    ],
    "Basically a brownie in cookie form. Smaller cookies: check from 8 min. Doubles easily.",
    3, // evening before: make the dough and chill it overnight
  ),
  build(
    "viennese-biscuits", "Viennese biscuit selection box", 30, "biscuits", ["biscuits", "chocolate", "christmas", "gifts"],
    [
      [375, "g", "salted butter", "softened (250 g vanilla, 125 g cocoa)"],
      [360, "g", "plain flour"],
      [75, "g", "icing sugar"],
      [1, "tsp", "vanilla extract"],
      [15, "g", "cocoa powder"],
      [200, "g", "milk chocolate", "for dipping"],
    ],
    [
      ["Vanilla dough: cream 250 g butter with 50 g icing sugar, add ½ tsp vanilla and 240 g flour", 8, "a"],
      ["Cocoa dough: same again in a second bowl, with 125 g butter, 25 g icing sugar, ½ tsp vanilla, 120 g flour and the cocoa", 8, "a"],
      ["Line the baking trays and fill the piping bags", 5, "a"],
      ["Pipe S shapes, circles and fingers onto the trays", 15, "a+"],
      ["Chill", 60, "p"],
      ["Bake, turning the trays halfway", 10, "p", 170],
      ["Leave to cool completely", 30, "p"],
      ["Melt the milk chocolate", 5, "a", undefined, [6]],
      ["Dip the biscuits in the chocolate", 10, "a+", undefined, [7, 8]],
      ["Chill until the chocolate sets", 20, "p"],
    ],
    "A homemade Christmas selection box, perfect with a cup of tea.",
  ),
  build(
    "shortbread", "Shortbread", 12, "biscuits", ["biscuits", "shortbread", "quick"],
    [
      [125, "g", "salted butter", "softened"],
      [55, "g", "caster sugar", "plus extra to finish"],
      [180, "g", "plain flour"],
    ],
    [
      ["Line a large baking tray with baking paper", 2, "a"],
      ["Beat the butter and sugar until smooth", 5, "a"],
      ["Stir in the flour until combined (don't overmix)", 3, "a"],
      ["Knead just enough to make a smooth ball", 2, "a"],
      ["Roll out gently to 1 cm thick", 5, "a"],
      ["Cut into rounds or fingers, put on the tray, prick with a fork, sprinkle with sugar", 10, "a+"],
      ["Chill", 20, "p"],
      ["Bake until pale golden (170 °C if fan)", 18, "p", 190],
      ["Cool on a wire rack", 20, "p"],
    ],
  ),
  build(
    "brown-butter-cookies", "Brown butter cookies", 16, "cookies", ["cookies", "chocolate", "brown butter"],
    [
      [150, "g", "salted butter"],
      [100, "g", "brown sugar", "light or dark"],
      [60, "g", "granulated sugar"],
      [1, "count", "large egg"],
      [0.5, "tsp", "vanilla bean paste", "or extract"],
      [150, "g", "plain flour"],
      [0.25, "tsp", "baking powder"],
      [0.25, "tsp", "bicarbonate of soda"],
      [3, "g", "salt"],
      [370, "g", "semi-sweet chocolate", "chopped: 220 g for the dough, 150 g for the tops (optional)"],
      [null, null, "flaky sea salt", "for sprinkling"],
    ],
    [
      ["Line two baking trays", 2, "a"],
      ["Brown the butter in a pan, swirling and whisking, until golden and nutty", 6, "a"],
      ["Weigh 110 g of the brown butter into a bowl and leave to cool", 18, "p"],
      ["Mix in both sugars", 2, "a"],
      ["Whisk in the egg until paler and thicker", 2, "a"],
      ["Mix in the vanilla", 1, "a"],
      ["Add the flour, raising agents and salt; mix until a few streaks remain", 2, "a"],
      ["Mix in 220 g of the chopped chocolate", 2, "a"],
      ["Scoop 45 g balls, 6 per tray; press the rest of the chocolate on top if you like", 10, "a+", undefined, [1, 8]],
      ["Bake the first tray until the edges are set, then bang the tray", 12, "p", 180],
      ["Sprinkle with flaky salt and cool on the tray", 10, "p"],
      ["Scoop the next tray of balls", 5, "a+", undefined, [9]],
      ["Bake the next tray", 12, "p", 180, [10, 12]],
      ["Sprinkle with flaky salt and cool on the tray", 10, "p"],
      ["Move everything to a wire rack to cool completely", 20, "p", undefined, [11, 14]],
    ],
    "Doubling? Scale the 110 g brown butter in step 3 by hand. Keeps 3 days in an airtight tin.",
  ),
  build(
    "gingerbread", "Gingerbread cookies", 25, "cookies", ["cookies", "gingerbread", "spiced", "christmas"],
    [
      [125, "g", "salted butter", "room temperature"],
      [150, "g", "brown sugar"],
      [125, "g", "black treacle", "or molasses"],
      [1, "count", "large egg", "room temperature"],
      [400, "g", "plain flour"],
      [0.5, "tsp", "salt"],
      [0.5, "tsp", "bicarbonate of soda"],
      [1, "tbsp", "ground ginger"],
      [1, "tsp", "ground cinnamon"],
      [0.25, "tsp", "ground cardamom"],
      [0.25, "tsp", "ground nutmeg"],
      [0.25, "tsp", "ground cloves"],
      [0.25, "tsp", "ground allspice"],
      [null, null, "black pepper", "a few turns (optional)"],
    ],
    [
      ["Beat the butter, sugar and treacle until light and fluffy", 5, "a"],
      ["Add the egg and mix well", 1, "a"],
      ["Sift in the flour, salt, bicarb and spices; mix until just combined", 5, "a"],
      ["Pat the dough into a rectangle on floured baking paper", 3, "a"],
      ["Cover with more paper and roll to 6 mm thick", 5, "a"],
      ["Chill until firm (up to 3 days)", 120, "p"],
      ["Line 2–3 baking trays", 3, "a", undefined, []],
      ["Cut out shapes and arrange on the trays", 15, "a+", undefined, [6, 7]],
      ["Freeze the cut-outs to firm up", 12, "p"],
      ["Re-roll the scraps, chill briefly, cut more cookies", 25, "a+", undefined, [8]],
      ["Bake until set at the edges and just golden", 14, "p", 165, [9, 10]],
      ["Leave on the tray to cool", 10, "p"],
      ["Move to a wire rack to cool completely", 20, "p"],
    ],
    "Dough keeps 3 days in the fridge, so it splits well across days. Keeps a week once baked.",
    6, // evening before: make, roll and chill the dough
  ),
  build(
    "chewy-caramels", "Chewy caramels", 36, "caramels", ["caramel", "sweets", "gifts", "christmas"],
    [
      [300, "g", "sugar", "white or cane"],
      [113, "g", "salted butter", "room temperature"],
      [120, "ml", "double cream", "room temperature"],
      [null, null, "wax paper", "for wrapping"],
    ],
    [
      ["Line a 20 cm square tin with baking paper (extra over the sides for lifting) and lightly butter it", 3, "a"],
      ["Melt the sugar in a heavy saucepan over a medium heat; don't stir until it starts melting, then stir gently to a clear amber syrup", 10, "a"],
      ["Carefully add the butter (it bubbles and steams) and stir until smooth", 2, "a"],
      ["Pour in the cream a little at a time, stirring constantly, until smooth", 3, "a"],
      ["Cook to 118–120 °C on a sugar thermometer (or a drop in cold water forms a soft ball)", 10, "a"],
      ["Pour into the tin without scraping the pan", 1, "a"],
      ["Cool completely at room temperature", 90, "p"],
      ["Lift out by the paper, cut into small squares and wrap each in wax paper", 20, "a+"],
    ],
    "117 °C soft, 118–120 °C chewy (recommended), 120–121 °C firm. Butter and cream must be at room temperature; " +
      "if it separates, take off the heat, add 15–30 ml warm cream and whisk hard. Don't scrape the pan when pouring. " +
      "Sticky to cut? Freeze the slab 10 min and use a lightly greased knife. Keeps 2 weeks wrapped, a month in the fridge.",
    7, // evening before: cook, pour and leave to cool overnight
  ),
];
