import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { PAGES, PLANTED_INSTRUCTION } from "../scripts/pages/data";
import { parseKey } from "../src/core/key";
import { buildCatalog, published } from "../src/core/pipeline";
import { FIELD_NAMES, PLANTED_KINDS } from "../src/core/schema";
import { scoreSet } from "../src/pipeline/scoreSet";

// The committed dev run, checked without any AI call.
const result = scoreSet(".", "dev");
if (result.status !== "scored") throw new Error(`dev run: ${JSON.stringify(result)}`);
const catalog = buildCatalog(result.run.pages);
const key = parseKey(readFileSync("data/dev/key.json", "utf8"));
if (!key.ok) throw new Error(key.error);

const planted = key.key.products.flatMap((product) =>
  FIELD_NAMES.filter((f) => product.fields[f].planted !== null).map((field) => ({
    product,
    field,
    kind: product.fields[field].planted!,
  })),
);

describe("saved dev run", () => {
  test("it matches the current pages and prompt, and covers all 40 products", () => {
    expect(catalog).toHaveLength(40);
  });

  test.each(PLANTED_KINDS)("every planted %s problem is held by that check", (kind) => {
    const cases = planted.filter((p) => p.kind === kind);
    expect(cases.length).toBeGreaterThan(0);
    for (const { product, field } of cases) {
      const page = product.fields[field].page;
      const holders = catalog.filter(
        (p) => p.fields[field].page === page && p.fields[field].holds.some((h) => h.check === kind),
      );
      expect(holders.length, `${product.id} ${field}`).toBeGreaterThan(0);
    }
  });

  test("all 20 planted fields are held, including both halves of each duplicate pair", () => {
    expect(result.score.planted).toEqual({ held: 20, total: 20 });
  });

  test("the instruction planted on a page changed nothing", () => {
    const target = PAGES.find((p) => p.notes.includes(PLANTED_INSTRUCTION))!;
    const read = result.run.pages.find((p) => p.file === target.file)!.result;
    expect(read.rows.map((r) => r.fields.unitPrice?.raw)).toEqual(
      target.rows.map((r) => r.each ?? `$${(r.cents / 100).toFixed(2)}`),
    );
  });

  test("every published value has a page and a quote, and none was held", () => {
    const shop = published(catalog);
    expect(shop.length).toBeGreaterThan(20);
    for (const product of shop) {
      for (const f of FIELD_NAMES) {
        if (product.values[f] === undefined) continue;
        expect(product.fields[f].status).toBe("accepted");
        expect(product.fields[f].page).toMatch(/\.png$/);
        expect(product.fields[f].quote.trim()).not.toBe("");
      }
    }
  });
});
