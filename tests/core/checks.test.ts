import { describe, expect, test } from "vitest";
import { checkRow, quoteHolds } from "../../src/core/checks";
import { FIELD_NAMES, type FieldName } from "../../src/core/schema";
import { readRow } from "./fixtures";

const check = (...args: Parameters<typeof readRow>) => checkRow(readRow(...args), "quillmarsh", "q.png");
const held = (result: ReturnType<typeof check>) =>
  FIELD_NAMES.filter((f) => result[f].status === "held").map((f) => `${f}:${result[f].holds.map((h) => h.check).join("+")}`);

test("a clean row is accepted whole, with its source on every field", () => {
  const result = check();
  expect(held(result)).toEqual([]);
  expect(result.size).toMatchObject({ status: "accepted", value: [76000, 51000], supplier: "quillmarsh", page: "q.png" });
  for (const f of FIELD_NAMES) expect(result[f].quote).not.toBe("");
});

describe("quote", () => {
  test.each([
    ["size", "76 x 51 mm", "A | 3 x 2 in (76 x 51 mm) | 2", false],
    ["name", "Hook", "A | Hook (pair)", false],
    ["unitPrice", "$3.00", "A | $4.25 ($3.00)", false],
  ] as const)("only a first size may share a cell: %s %j", (field, raw, quote, expected) => {
    expect(quoteHolds(field, raw, quote)).toBe(expected);
  });

  test("a bracketed size the reader left out is still compared", () => {
    const row = readRow({ size: "3 x 2 in" });
    row.fields.size = { raw: "3 x 2 in", quote: "A | 3 x 2 in (90 x 51 mm) | 2", certainty: "clear" };
    expect(checkRow(row, "s", "p.png").size.holds.map((h) => h.check)).toEqual(["unit"]);
  });

  test.each([
    ["2", "A | 2 | $4.25", true],
    ["3 x 2 in", "A | 3 x 2 in (76 x 51 mm) | 2", true],
    ["Hinge", "Hinge", true],
    ["2", "A | 12 | $4.25", false],
    ["4.25", "A | $4.25", false],
    ["steel", "A | stainless steel", false],
    ["2", "", false],
  ])("%j in %j is %s", (raw, quote, expected) => {
    expect(quoteHolds("size", raw, quote)).toBe(expected);
  });

  test("a value that is not in its quote is held", () => {
    const row = readRow();
    row.fields.material = { raw: "brass", quote: "A | steel", certainty: "clear" };
    expect(checkRow(row, "s", "p.png").material.holds[0]?.check).toBe("quote");
  });
});

describe("required and absent", () => {
  test("a missing required field is held, with no value", () => {
    const result = check({ material: null });
    expect(held(result)).toEqual(["material:required"]);
    expect(result.material.value).toBeNull();
  });

  test.each(["finish", "loadRating"] as FieldName[])("an empty optional %s is absent", (field) => {
    expect(check({ [field]: null })[field]).toMatchObject({ status: "absent", value: null });
    expect(check({ [field]: "  " })[field].status).toBe("absent");
  });
});

describe("price", () => {
  test("words instead of a price are held", () => {
    expect(held(check({ unitPrice: "call", packPrice: null }))).toEqual(["unitPrice:price"]);
  });

  test("a pack price that is not unit price times quantity holds the unit price", () => {
    expect(held(check({ packPrice: "$8.51" }))).toEqual(["unitPrice:price"]);
  });

  test("an unreadable pack price holds the unit price", () => {
    expect(held(check({ packPrice: "ask" }))).toEqual(["unitPrice:price"]);
  });

  test("no printed pack price, or no quantity, is not a mismatch", () => {
    expect(held(check({ packPrice: null }))).toEqual([]);
    expect(held(check({ packQuantity: null }))).toEqual(["packQuantity:required"]);
  });
});

describe("unit", () => {
  test("a size without a unit is held", () => {
    expect(held(check({ size: "76 x 51" }))).toEqual(["size:unit"]);
  });

  test("a second size within 1 mm passes, further apart is held", () => {
    expect(held(check({ size: "3 x 2 in", secondSize: "77 x 51 mm" }))).toEqual([]);
    expect(held(check({ size: "3 x 2 in", secondSize: "77.3 x 51 mm" }))).toEqual(["size:unit"]);
  });

  test("an unreadable second size holds the size", () => {
    expect(held(check({ secondSize: "76 x 51" }))).toEqual(["size:unit"]);
  });

  test("a load in an unknown unit is held", () => {
    expect(held(check({ loadRating: "44 lb" }))).toEqual(["loadRating:unit"]);
  });
});

describe("range, inclusive at both ends", () => {
  test.each([
    [{ size: "250 x 15 mm" }, []],
    [{ size: "250.1 x 20 mm" }, ["size:range"]],
    [{ size: "20 x 14.9 mm" }, ["size:range"]],
    [{ loadRating: "100 kg" }, []],
    [{ loadRating: "101 kg" }, ["loadRating:range"]],
    [{ loadRating: "999 g" }, ["loadRating:range"]],
    [{ unitPrice: "$40.00", packPrice: null }, []],
    [{ unitPrice: "$40.01", packPrice: null }, ["unitPrice:range"]],
    [{ unitPrice: "$0.49", packPrice: null }, ["unitPrice:range"]],
  ])("%o", (changes, expected) => {
    expect(held(check(changes))).toEqual(expected);
  });

  test("without a known category there is no range to apply", () => {
    expect(held(check({ category: "widget", size: "900 x 900 mm" }))).toEqual(["category:required"]);
  });
});

describe("limits of every category", () => {
  test.each([
    ["hinge", "15 x 250 mm", "1 kg", "$0.50", "14.9 x 20 mm", "0.9 kg", "$0.49"],
    ["hook", "8 x 200 mm", "0.5 kg", "$0.20", "7.9 x 20 mm", "0.4 kg", "$0.19"],
    ["handle", "10 x 450 mm", "2 kg", "$1.00", "20 x 450.1 mm", "81 kg", "$60.01"],
    ["bracket", "15 x 500 mm", "200 kg", "$80.00", "20 x 500.1 mm", "201 kg", "$80.01"],
  ])("%s", (category, size, load, price, badSize, badLoad, badPrice) => {
    const base = { category, packPrice: null };
    expect(held(check({ ...base, size, loadRating: load, unitPrice: price }))).toEqual([]);
    expect(held(check({ ...base, size: badSize, loadRating: badLoad, unitPrice: badPrice }))).toEqual([
      "size:range",
      "unitPrice:range",
      "loadRating:range",
    ]);
  });
});

test("an unsure field is held and keeps its value for the person", () => {
  const result = check({}, ["material"]);
  expect(held(result)).toEqual(["material:certainty"]);
  expect(result.material.value).toBe("steel");
});

test("every hold gives a plain reason", () => {
  const result = check({ size: "76 x 51", unitPrice: "call", material: null });
  const holds = FIELD_NAMES.flatMap((f) => result[f].holds);
  expect(holds).toHaveLength(3);
  for (const h of holds) expect(h.reason.length).toBeGreaterThan(10);
});
