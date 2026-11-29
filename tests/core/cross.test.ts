import { describe, expect, test } from "vitest";
import { checkRow } from "../../src/core/checks";
import { type Note, type Product, checkConflicts, checkDuplicates, similarNames } from "../../src/core/cross";
import { FIELD_NAMES, type FieldName } from "../../src/core/schema";
import { readRow } from "./fixtures";

let next = 0;
function product(changes: Parameters<typeof readRow>[0] = {}, supplier = "quillmarsh"): Product {
  next += 1;
  const row = readRow({ sku: `QM-${1000 + next}-A`, name: `Item ${next} thing`, ...changes });
  return { id: `p${next}`, supplier, fields: checkRow(row, supplier, "q.png"), packPrice: row.packPrice?.raw ?? null, secondSize: null };
}
const heldBy = (p: Product, check: string) =>
  FIELD_NAMES.filter((f) => p.fields[f].holds.some((h) => h.check === check));
const note = (field: Note["field"], raw: string | null, skus: string[], supplier = "quillmarsh"): Note => ({
  supplier,
  page: "q.png",
  quote: `${skus.join(", ")}: ${raw}`,
  skus,
  field,
  raw,
});

describe("duplicate", () => {
  test("the same SKU, ignoring case and punctuation, holds SKU and name on both", () => {
    const a = product({ sku: "OS.472G", size: "100 x 18 mm" });
    const b = product({ sku: "os-472g", size: "150 x 20 mm" });
    checkDuplicates([a, b]);
    expect(heldBy(a, "duplicate")).toEqual(["sku", "name"]);
    expect(heldBy(b, "duplicate")).toEqual(["sku", "name"]);
  });

  test("same category, material, finish and size with similar names", () => {
    const a = product({ name: "Twin wall hook", finish: null });
    const b = product({ name: "Wall hook twin", finish: null });
    checkDuplicates([a, b]);
    expect(heldBy(a, "duplicate")).toEqual(["sku", "name"]);
    expect(heldBy(b, "duplicate")).toEqual(["sku", "name"]);
  });

  test.each([
    ["one size step apart", { size: "89 x 51 mm" }],
    ["another finish", { finish: "black" }],
    ["no finish against a finish", { finish: null }],
    ["another material", { material: "brass" }],
    ["another category", { category: "bracket" }],
    ["an unrelated name", { name: "Gate latch" }],
  ])("does not hold a near miss: %s", (_, change) => {
    const a = product({ name: "Butt hinge" });
    const b = product({ name: "Butt hinge", ...change });
    checkDuplicates([a, b]);
    expect(heldBy(a, "duplicate")).toEqual([]);
    expect(heldBy(b, "duplicate")).toEqual([]);
  });

  test("a metric and an imperial listing of one size, and a plural name, are still alike", () => {
    const a = product({ name: "Butt hinge", size: "3 x 2 in", packPrice: null });
    const b = product({ name: "Butt hinges", size: "76 x 51 mm", packPrice: null });
    checkDuplicates([a, b]);
    expect(heldBy(a, "duplicate")).toEqual(["sku", "name"]);
  });

  test("one product listed twice with two prices holds both prices", () => {
    const a = product({ sku: "A-1", name: "Butt hinge", unitPrice: "$4.00", packPrice: null });
    const b = product({ sku: "A-1", name: "Butt hinge", unitPrice: "$5.00", packPrice: null });
    checkDuplicates([a, b]);
    expect(heldBy(a, "conflict")).toEqual(["unitPrice"]);
    expect(heldBy(b, "conflict")).toEqual(["unitPrice"]);
  });

  test("two different products sharing a SKU are not in conflict", () => {
    const a = product({ sku: "A-1", name: "Mending plate", size: "100 x 18 mm" });
    const b = product({ sku: "A-1", name: "Flat mending bar", size: "150 x 20 mm" });
    checkDuplicates([a, b]);
    expect(heldBy(a, "conflict")).toEqual([]);
    expect(heldBy(b, "duplicate")).toEqual(["sku", "name"]);
  });

  test("name similarity is half the words or more", () => {
    expect(similarNames("Coat hook", "Coat hook large")).toBe(true);
    expect(similarNames("Mending plate", "Flat mending bar")).toBe(false);
    expect(similarNames("Cup pull", "Ring pull")).toBe(false);
  });

  test("missing values never make two products alike", () => {
    const a = product({ name: "Utility hook", material: null });
    const b = product({ name: "Utility hook", material: null });
    checkDuplicates([a, b]);
    expect(heldBy(a, "duplicate")).toEqual([]);
  });
});

describe("conflict", () => {
  test.each([
    ["packQuantity", "4"],
    ["unitPrice", "$7.95"],
    ["loadRating", "25 kg"],
    ["material", "brass"],
    ["size", "80 x 51 mm"],
  ] as [FieldName, string][])("a note that gives another %s holds it", (field, raw) => {
    const p = product();
    checkConflicts([p], [note(field, raw, [p.fields.sku.raw])]);
    expect(heldBy(p, "conflict")).toEqual([field]);
  });

  test.each([
    ["material", "Steel"],
    ["unitPrice", "$4,25"],
    ["size", "76.5 x 51 mm"],
  ] as [FieldName, string][])("a note that agrees on %s holds nothing", (field, raw) => {
    const p = product();
    checkConflicts([p], [note(field, raw, [p.fields.sku.raw])]);
    expect(heldBy(p, "conflict")).toEqual([]);
  });

  test("an unreadable note value holds the field", () => {
    const p = product();
    checkConflicts([p], [note("unitPrice", "ask", [p.fields.sku.raw])]);
    expect(heldBy(p, "conflict")).toEqual(["unitPrice"]);
  });

  test("a different pack price in a note holds the unit price", () => {
    const p = product();
    checkConflicts([p], [note("packPrice", "$9.00", [p.fields.sku.raw])]);
    expect(heldBy(p, "conflict")).toEqual(["unitPrice"]);
  });

  test("a value stated for a field the row leaves empty is a conflict", () => {
    const p = product({ loadRating: null });
    checkConflicts([p], [note("loadRating", "5 kg", [p.fields.sku.raw])]);
    expect(p.fields.loadRating.status).toBe("held");
  });

  test("a note naming one product leaves the others alone", () => {
    const a = product();
    const b = product();
    checkConflicts([a, b], [note("material", "brass", [a.fields.sku.raw])]);
    expect(heldBy(a, "conflict")).toEqual(["material"]);
    expect(heldBy(b, "conflict")).toEqual([]);
  });

  test("an agreeing pack price note holds nothing when the row prints no pack price", () => {
    const p = product({ packPrice: null });
    checkConflicts([p], [note("packPrice", "$8.50", [p.fields.sku.raw])]);
    expect(heldBy(p, "conflict")).toEqual([]);
  });

  test("notes reach only the named product of the same supplier", () => {
    const a = product();
    const b = product();
    checkConflicts([a, b], [note("material", "brass", [a.fields.sku.raw], "tobrun"), note(null, null, [b.fields.sku.raw])]);
    expect([...heldBy(a, "conflict"), ...heldBy(b, "conflict")]).toEqual([]);
  });
});
