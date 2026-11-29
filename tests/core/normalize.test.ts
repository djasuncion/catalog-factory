import { describe, expect, test } from "vitest";
import {
  parseCategory,
  parseLoad,
  parseMoney,
  parseQuantity,
  parseSize,
  parseText,
} from "../../src/core/normalize";

const value = (r: { ok: boolean; value?: unknown }) => (r.ok ? r.value : "error");
const problem = (r: { ok: boolean; problem?: string }) => (r.ok ? "none" : r.problem);

describe("money", () => {
  test.each([
    ["$4.25", 425],
    ["4.25", 425],
    ["$ 0.40", 40],
    ["$4,25", 425],
    ["$480.00", 48000],
    ["$1,200.00", 120000],
    ["$12", 1200],
  ])("%s is %i cents", (raw, cents) => {
    expect(value(parseMoney(raw))).toBe(cents);
  });

  test.each(["call", "", "$0.00", "-$4.25", "$4.2", "$1,200", "$4.255", "0,123.45", "01,200.00", "4.25 EUR", "£4.25", "$4.25 - $5.00"])(
    "%j is a price problem",
    (raw) => {
      expect(problem(parseMoney(raw))).toBe("price");
    },
  );
});

describe("size", () => {
  test.each([
    ["76 x 51 mm", [76000, 51000]],
    ["50mm x 38mm", [50000, 38000]],
    ["4,5 x 2 cm", [45000, 20000]],
    ["15 x 1,2 cm", [150000, 12000]],
    ["18 x 4.8 cm", [180000, 48000]],
    ["3 x 2 in", [76200, 50800]],
    ["5 1/2 x 1 1/4 in", [139700, 31750]],
    ["2 1/4 x 3/4 in", [57150, 19050]],
    ['8 x 1 1/4"', [203200, 31750]],
    ["76 × 51 MM", [76000, 51000]],
  ])("%s", (raw, um) => {
    expect(value(parseSize(raw))).toEqual(um);
  });

  test.each([
    "50 x 50",
    "50 x 50 ft",
    "50 mm",
    "50 x 40 x 30 mm",
    "50 cm x 40 mm",
    "1/0 x 2 in",
    "0 x 20 mm",
    "1,200 x 20 mm",
    "1.200 x 20 mm",
    "11/4 x 2 in",
    "1 5/4 x 2 in",
    "about 50 x 40 mm",
    "",
  ])("%j is a unit problem", (raw) => {
    expect(problem(parseSize(raw))).toBe("unit");
  });
});

describe("load", () => {
  test.each([
    ["8 kg", 8000],
    ["0,5 kg", 500],
    ["2.5kg", 2500],
    ["750 g", 750],
  ])("%s", (raw, grams) => {
    expect(value(parseLoad(raw))).toBe(grams);
  });

  test.each(["900", "20 lb", "heavy", "0 kg", "1.200 g", "0.5 g"])("%j is a unit problem", (raw) => {
    expect(problem(parseLoad(raw))).toBe("unit");
  });
});

describe("quantity, category and text", () => {
  test("whole positive quantities only", () => {
    expect(value(parseQuantity(" 10 "))).toBe(10);
    for (const raw of ["0", "2.5", "two", "2-4", ""]) expect(problem(parseQuantity(raw))).toBe("format");
  });

  test("categories ignore case and plurals", () => {
    expect(value(parseCategory("Hinge"))).toBe("hinge");
    expect(value(parseCategory("HOOKS"))).toBe("hook");
    expect(problem(parseCategory("widget"))).toBe("format");
  });

  test("text is trimmed with single spaces, case kept", () => {
    expect(value(parseText("  Butt   hinge "))).toBe("Butt hinge");
    expect(problem(parseText("   "))).toBe("format");
  });
});
