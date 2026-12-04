// Shopping list sections, like supermarket aisles.

export type Category = { id: string; name: string; emoji: string };

const DAIRY: Category = { id: "dairy", name: "Dairy & eggs", emoji: "🧈" };
const FLOUR: Category = { id: "flour", name: "Flour & raising agents", emoji: "🌾" };
const SUGAR: Category = { id: "sugar", name: "Sugar & syrups", emoji: "🍬" };
const CHOCOLATE: Category = { id: "chocolate", name: "Chocolate & spreads", emoji: "🍫" };
const SPICES: Category = { id: "spices", name: "Spices & flavourings", emoji: "🌿" };
const CEREALS: Category = { id: "cereals", name: "Biscuits, cereals & nuts", emoji: "🥣" };
const OILS: Category = { id: "oils", name: "Oils", emoji: "🫒" };
const WRAPPING: Category = { id: "wrapping", name: "Paper, cases & wrapping", emoji: "🎀" };
export const OTHER: Category = { id: "other", name: "Other", emoji: "🛒" };

/** Every section, in the order the shopping list shows them. */
export const CATEGORY_ORDER: Category[] = [DAIRY, FLOUR, SUGAR, CHOCOLATE, SPICES, CEREALS, OILS, WRAPPING, OTHER];

// Each item goes in the first section whose pattern matches its name, so order matters:
// "milk chocolate" must hit Chocolate before Dairy sees "milk", and "peanut butter"
// must hit Chocolate & spreads before Dairy sees "butter".
const RULES: [Category, RegExp][] = [
  [CHOCOLATE, /chocolate|cocoa|spread|nutella|peanut butter/],
  [SPICES, /vanilla|extract|ginger|cinnamon|cardamom|nutmeg|cloves|allspice|mixed spice|pepper|salt\b|essence/],
  [DAIRY, /butter|cream|milk|\beggs?\b|yogh?urt|cheese/],
  [SUGAR, /sugar|treacle|molasses|syrup|honey|vergeoise/],
  [FLOUR, /flour|baking powder|bicarbonate|bicarb|yeast|cream of tartar/],
  [CEREALS, /biscuit|cornflakes|oats|nuts?\b|almonds|hazelnuts|walnuts|pecans|coconut|raisins|sultanas/],
  [OILS, /\boil\b/],
  [WRAPPING, /paper|cases|foil|cling film|ribbon|labels?\b|cellophane/],
];

export function categoryOf(item: string): Category {
  const name = item.toLowerCase();
  return RULES.find(([, pattern]) => pattern.test(name))?.[0] ?? OTHER;
}
