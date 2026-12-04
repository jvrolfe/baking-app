import { describe, expect, it } from "vitest";
import {
  cupsToAmount,
  fahrenheitToCelsius,
  formatAmount,
  parseQuantity,
  toBaseAmount,
} from "./units";

describe("toBaseAmount", () => {
  it("keeps metric base units as they are", () => {
    expect(toBaseAmount(250, "g", "plain flour")).toEqual({ quantity: 250, unit: "g" });
    expect(toBaseAmount(3, "count", "eggs")).toEqual({ quantity: 3, unit: "count" });
  });

  it("stores kg and l as g and ml", () => {
    expect(toBaseAmount(1.2, "kg", "flour")).toEqual({ quantity: 1200, unit: "g" });
    expect(toBaseAmount(0.5, "l", "milk")).toEqual({ quantity: 500, unit: "ml" });
  });

  it("stores spoons as ml", () => {
    expect(toBaseAmount(1, "tsp", "vanilla extract")).toEqual({ quantity: 5, unit: "ml" });
    expect(toBaseAmount(2, "tbsp", "milk")).toEqual({ quantity: 30, unit: "ml" });
    expect(toBaseAmount(0.5, "tsp", "salt")).toEqual({ quantity: 2.5, unit: "ml" });
  });

  it("converts imperial weights and volumes, rounded to 1 decimal place", () => {
    expect(toBaseAmount(1, "oz", "chocolate")).toEqual({ quantity: 28.4, unit: "g" });
    expect(toBaseAmount(1, "lb", "butter")).toEqual({ quantity: 453.6, unit: "g" });
    expect(toBaseAmount(4, "fl oz", "milk")).toEqual({ quantity: 118.3, unit: "ml" });
    expect(toBaseAmount(1, "stick", "butter")).toEqual({ quantity: 113, unit: "g" });
  });
});

describe("cupsToAmount", () => {
  it("converts dry ingredients to grams", () => {
    expect(cupsToAmount(1, "plain flour")).toEqual({ quantity: 125, unit: "g" });
    expect(cupsToAmount(0.5, "caster sugar")).toEqual({ quantity: 100, unit: "g" });
  });

  it("ignores case and stray spaces in the item name", () => {
    expect(cupsToAmount(1, "  Plain Flour ")).toEqual({ quantity: 125, unit: "g" });
  });

  it("converts liquids to ml", () => {
    expect(cupsToAmount(1, "milk")).toEqual({ quantity: 240, unit: "ml" });
  });
});

describe("fahrenheitToCelsius", () => {
  it("rounds to the nearest 5 °C like an oven dial", () => {
    expect(fahrenheitToCelsius(350)).toBe(175);
    expect(fahrenheitToCelsius(425)).toBe(220);
    expect(fahrenheitToCelsius(400)).toBe(205);
  });
});

describe("parseQuantity", () => {
  it("reads whole numbers, decimals and fractions", () => {
    expect(parseQuantity("250")).toBe(250);
    expect(parseQuantity("1.5")).toBe(1.5);
    expect(parseQuantity(".5")).toBe(0.5);
    expect(parseQuantity("1/2")).toBe(0.5);
    expect(parseQuantity("1 1/2")).toBe(1.5);
  });

  it("rejects things that aren't positive numbers", () => {
    expect(parseQuantity("")).toBeNull();
    expect(parseQuantity("abc")).toBeNull();
    expect(parseQuantity("0")).toBeNull();
    expect(parseQuantity("1/0")).toBeNull();
  });
});

describe("formatAmount", () => {
  it("shows g and ml below 1000", () => {
    expect(formatAmount({ quantity: 250, unit: "g" })).toBe("250 g");
    expect(formatAmount({ quantity: 2.5, unit: "ml" })).toBe("2.5 ml");
  });

  it("switches to kg and l from 1000 upwards", () => {
    expect(formatAmount({ quantity: 1000, unit: "g" })).toBe("1 kg");
    expect(formatAmount({ quantity: 1250, unit: "ml" })).toBe("1.25 l");
  });

  it("shows counts as plain numbers", () => {
    expect(formatAmount({ quantity: 2, unit: "count" })).toBe("2");
  });
});
