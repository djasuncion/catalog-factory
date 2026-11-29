import { describe, expect, test } from "vitest";
import devDescribe from "../../data/runs/dev/describe.json";
import devRead from "../../data/runs/dev/read.json";
import holdoutDescribe from "../../data/runs/holdout/describe.json";
import holdoutRead from "../../data/runs/holdout/read.json";
import recorded from "../../data/runs/decisions.json";
import { LIMITS } from "../../src/core/limits";
import type { Decision } from "../../src/core/pipeline";
import { CATEGORIES } from "../../src/core/schema";
import type { DescribeRun } from "../../src/pipeline/describe";
import type { ReadRun } from "../../src/pipeline/run";
import { type Run, buildBase, buildShop } from "../../src/site/model";
import { drawingShapes } from "../../src/site/parts/drawingShapes";
import { parseRoute } from "../../src/site/router";
import { filterShop } from "../../src/site/search";
import { loadDecisions, saveDecisions } from "../../src/site/storage";

const runs: Run[] = [
  { read: devRead as ReadRun, describe: devDescribe as DescribeRun },
  { read: holdoutRead as ReadRun, describe: holdoutDescribe as DescribeRun },
];
const base = buildBase(runs);
const decisions = recorded.decisions as Decision[];
const start = buildShop(base, decisions);

describe("the starting shop", () => {
  test("every recorded decision still applies", () => {
    expect(start.refused).toEqual([]);
  });

  test("all 60 products are accounted for, and joining the sets changes no result", () => {
    expect(base.products).toHaveLength(60);
    const apart = runs.flatMap((r) => buildBase([r]).products);
    expect(base.products).toEqual(apart);
  });

  test("every published value has a source page the site ships", async () => {
    const { PAGE_FILES, pageUrl } = await import("../../src/site/data");
    for (const product of start.shop) {
      for (const field of Object.values(product.fields)) {
        if (field.status !== "accepted") continue;
        expect(PAGE_FILES).toContain(field.page);
        expect(pageUrl(field.page)).not.toBe("");
        expect(field.quote.trim()).not.toBe("");
      }
    }
  });

  test("the site imports page images and never an answer key", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const files = readdirSync("src/site", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) expect(readFileSync(`src/site/${file}`, "utf8"), file).not.toMatch(/key\.json|core\/key/);
  });

  test("every product is in the shop or waiting for review", () => {
    const seen = new Set([...start.shop, ...start.waiting].map((p) => p.id));
    expect(seen.size).toBe(base.products.length);
  });

  test("rejecting a needed value moves the product to the not published list", () => {
    const target = start.waiting.find((p) => p.fields.material.raw === "" && p.fields.material.status === "held")!;
    const after = buildShop(base, [...decisions, { productId: target.id, field: "material", action: "reject" }]);
    expect(after.removed.map((p) => p.id)).toContain(target.id);
    expect(after.shop.map((p) => p.id)).not.toContain(target.id);
    expect(after.shop.length + after.waiting.length + after.removed.length).toBeGreaterThanOrEqual(base.products.length);
  });

  test("something is left for the visitor to decide", () => {
    expect(start.waiting.length).toBeGreaterThan(5);
  });

  test("a description gives way to the template when a fact it uses changes", () => {
    const flush = start.waiting.find((p) => p.fields.name.raw === "Flush pull")!;
    const after = buildShop(base, [...decisions, { productId: flush.id, field: "unitPrice", action: "edit", value: "$7.40" }]);
    // Never published by the checks alone, so no description was written for it.
    expect(after.shop.find((p) => p.id === flush.id)?.descriptionSource).toBe("template");
    expect(start.shop.filter((p) => p.descriptionSource === "ai").length).toBeGreaterThan(20);

    const written = base.written.values().next().value!;
    const id = [...base.written.keys()][0]!;
    const changed = { ...base, written: new Map([[id, { ...written, values: { ...written.values, size: [1, 1] as [number, number] } }]]) };
    expect(buildShop(changed, []).shop.find((p) => p.id === id)?.descriptionSource).toBe("template");
  });
});

describe("search", () => {
  const all = { category: "", finish: "", query: "" };

  test("narrows by category, finish and every word", () => {
    expect(filterShop(start.shop, all)).toHaveLength(start.shop.length);
    const hinges = filterShop(start.shop, { ...all, category: "hinge", query: "steel hinge" });
    expect(hinges.length).toBeGreaterThan(0);
    for (const p of hinges) expect(p.values.category).toBe("hinge");
    for (const p of filterShop(start.shop, { ...all, finish: "black" })) expect(p.values.finish).toBe("black");
  });

  test("never finds a value that is held", () => {
    const product = structuredClone(start.shop[0]!);
    product.fields.material.raw = "secretite";
    delete product.values.material;
    expect(filterShop([product], { ...all, query: "secretite" })).toEqual([]);
  });
});

describe("drawings", () => {
  test.each(CATEGORIES)("a %s stays inside the frame at the smallest and largest sizes", (category) => {
    const [min, max] = LIMITS[category].size;
    for (const size of [[min, min], [max, max], [max, min], [min, max]] as [number, number][]) {
      for (const shape of drawingShapes(category, size)) {
        if (shape.kind === "circle") {
          expect(shape.cx).toBeGreaterThanOrEqual(0);
          expect(shape.cx).toBeLessThanOrEqual(200);
          expect(shape.cy).toBeGreaterThanOrEqual(0);
          expect(shape.cy).toBeLessThanOrEqual(150);
        } else {
          expect(shape.d).not.toMatch(/NaN|Infinity|undefined/);
        }
      }
    }
  });
});

describe("browser storage", () => {
  const memory = () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    } as unknown as Storage;
    return { data, get: () => storage };
  };
  const decision: Decision = { productId: "a", field: "sku", action: "accept" };

  test("decisions round trip, and a reset removes them", () => {
    const m = memory();
    saveDecisions([decision], m.get);
    expect(loadDecisions(m.get)).toEqual([decision]);
    saveDecisions([], m.get);
    expect(m.data.size).toBe(0);
  });

  test("stale or blocked storage gives an empty list", () => {
    const m = memory();
    m.data.set("catalog-factory.decisions.v1", '[{"bad":1}]');
    expect(loadDecisions(m.get)).toEqual([]);
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadDecisions(blocked)).toEqual([]);
    expect(() => saveDecisions([decision], blocked)).not.toThrow();
  });
});

test("routes fall back to the start screen", () => {
  expect(parseRoute("#/product/ossenby-3-r1")).toEqual({ screen: "product", id: "ossenby-3-r1" });
  expect(parseRoute("#/shop")).toEqual({ screen: "shop" });
  for (const hash of ["", "#/", "#/nope", "#/product/<script>"]) expect(parseRoute(hash)).toEqual({ screen: "start" });
});
