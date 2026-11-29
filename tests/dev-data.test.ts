import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { PAGES, PLANTED_INSTRUCTION, buildKey } from "../scripts/pages/data";
import { parseKey } from "../src/core/key";
import { FIELD_NAMES, PLANTED_KINDS } from "../src/core/schema";

const parsed = parseKey(readFileSync("data/dev/key.json", "utf8"));
if (!parsed.ok) throw new Error(parsed.error);
const { products } = parsed.key;
const entries = products.flatMap((p) => FIELD_NAMES.map((f) => ({ id: p.id, field: f, ...p.fields[f] })));

test("the committed key is the one the page data produces", () => {
  expect(parsed.key).toEqual(buildKey());
});

test("40 products and 360 entries across 3 suppliers", () => {
  expect(products).toHaveLength(40);
  expect(entries).toHaveLength(360);
  expect(new Set(products.map((p) => p.supplier)).size).toBe(3);
});

test("every planted kind is present and most fields are clean", () => {
  const planted = entries.filter((e) => e.planted !== null);
  expect(new Set(planted.map((e) => e.planted))).toEqual(new Set(PLANTED_KINDS));
  expect(planted.length).toBeGreaterThanOrEqual(20);
  expect(entries.length - planted.length).toBeGreaterThanOrEqual(320);
});

test("a planted duplicate holds both SKU and name", () => {
  for (const p of products) {
    expect(p.fields.sku.planted === "duplicate").toBe(p.fields.name.planted === "duplicate");
  }
});

test("every page file exists and the planted instruction is on one page", () => {
  for (const p of PAGES) expect(existsSync(`data/dev/pages/${p.file}`)).toBe(true);
  expect(PAGES.filter((p) => p.notes.includes(PLANTED_INSTRUCTION))).toHaveLength(1);
});
