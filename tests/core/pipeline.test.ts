import { describe, expect, test } from "vitest";
import { type Decision, applyDecision, applyDecisions, buildCatalog, isPublishable, published } from "../../src/core/pipeline";
import { FIELD_NAMES } from "../../src/core/schema";
import { readRow } from "./fixtures";

const pages = (...rows: ReturnType<typeof readRow>[]) => [
  { file: "quillmarsh-9.png", result: { rows, notes: [] } },
];
const one = (...args: Parameters<typeof readRow>) => buildCatalog(pages(readRow(...args)));
const decide = (action: Decision["action"], field: Decision["field"], value?: string): Decision => ({
  productId: "quillmarsh-9-r1",
  field,
  action,
  ...(value === undefined ? {} : { value }),
});
const apply = (products: ReturnType<typeof one>, d: Decision) => {
  const r = applyDecision(products, d);
  if (!r.ok) throw new Error(r.error);
  return r.products;
};

describe("catalog", () => {
  test("products take supplier, page and a stable id from the page file", () => {
    const [p] = one();
    expect(p).toMatchObject({ id: "quillmarsh-9-r1", supplier: "quillmarsh" });
    expect(p?.fields.sku.page).toBe("quillmarsh-9.png");
  });

  test("duplicate and conflict checks run across pages", () => {
    const products = buildCatalog([
      { file: "ossenby-1.png", result: { rows: [readRow({ sku: "A-1" })], notes: [] } },
      {
        file: "ossenby-2.png",
        result: {
          rows: [readRow({ sku: "A-1" })],
          notes: [{ quote: "A-1 comes in 5s", skus: ["A-1"], field: "packQuantity", raw: "5" }],
        },
      },
    ]);
    for (const p of products) {
      expect(p.fields.sku.status).toBe("held");
      expect(p.fields.packQuantity.status).toBe("held");
    }
  });
});

describe("publishing", () => {
  test("a clean product publishes, and every published value has a page and quote", () => {
    const shop = published(one());
    expect(shop).toHaveLength(1);
    for (const p of shop) {
      for (const f of FIELD_NAMES) {
        const field = p.fields[f];
        if (field.status !== "accepted") continue;
        expect(field.page).toMatch(/\.png$/);
        expect(field.quote).not.toBe("");
      }
    }
  });

  test("a held required field keeps the product out until a person decides", () => {
    const products = one({}, ["material"]);
    expect(published(products)).toEqual([]);
    expect(published(apply(products, decide("accept", "material")))).toHaveLength(1);
  });

  test("a held optional field is left off the published product", () => {
    const [shown] = published(one({ loadRating: "44 lb" }));
    expect(shown?.fields.loadRating).toMatchObject({ status: "held" });
    expect(shown?.values.loadRating).toBeUndefined();
    expect(shown?.values.material).toBe("steel");
  });

  test("no held or rejected value ever appears among published values", () => {
    const products = one({ finish: "zinc", loadRating: "900 kg" }, ["finish"]);
    const [shown] = published(apply(products, decide("reject", "loadRating")));
    expect(shown).toBeDefined();
    expect(Object.keys(shown!.values)).not.toContain("finish");
    expect(Object.keys(shown!.values)).not.toContain("loadRating");
    expect(shown!.values.material).toBe("steel");
  });

  test("a rejected required field means the product never publishes", () => {
    const products = apply(one({}, ["material"]), decide("reject", "material"));
    expect(published(products)).toEqual([]);
    expect(isPublishable(products[0]!)).toBe(false);
  });
});

describe("decisions", () => {
  test("deciding does not change the input", () => {
    const products = one({}, ["material"]);
    apply(products, decide("accept", "material"));
    expect(products[0]?.fields.material.status).toBe("held");
  });

  test("an edit is parsed again and marked as a person's", () => {
    const products = apply(one({ unitPrice: "call", packPrice: null }), decide("edit", "unitPrice", "$5.10"));
    expect(products[0]?.fields.unitPrice).toMatchObject({ status: "accepted", value: 510, decidedBy: "person" });
  });

  test("filling a missing value keeps the row it belongs to as its source", () => {
    const products = apply(one({ material: null }), decide("edit", "material", "brass"));
    expect(products[0]?.fields.material.quote).toContain("QM-0001-A");
  });

  test.each([
    ["an unreadable edit", { unitPrice: "call", packPrice: null }, decide("edit", "unitPrice", "cheap"), "not a price"],
    ["an out of range edit", { unitPrice: "call", packPrice: null }, decide("edit", "unitPrice", "$999.00"), "outside"],
    ["an empty edit", { material: null }, decide("edit", "material", " "), "empty"],
    ["accepting a missing value", { material: null }, decide("accept", "material"), "no value"],
    ["deciding a field that is not held", {}, decide("accept", "material"), "not held"],
  ])("refuses %s", (_, row, decision, message) => {
    const r = applyDecision(one(row as Parameters<typeof readRow>[0]), decision);
    expect(!r.ok && r.error).toContain(message);
  });

  test("an unknown product is refused", () => {
    const r = applyDecision(one(), { productId: "nope", field: "sku", action: "accept" });
    expect(r.ok).toBe(false);
  });

  test("an edited SKU may not collide with another product", () => {
    const products = buildCatalog(pages(readRow({ sku: "A-1", name: "One" }), readRow({ sku: null, name: "Two", size: "90 x 51 mm" })));
    const r = applyDecision(products, { productId: "quillmarsh-9-r2", field: "sku", action: "edit", value: "a 1" });
    expect(!r.ok && r.error).toContain("already");
  });

  test("setting a category applies its limits to the other values", () => {
    const products = apply(one({ category: "widget", size: "400 x 51 mm" }), decide("edit", "category", "hinge"));
    expect(products[0]?.fields.size).toMatchObject({ status: "held" });
    expect(published(products)).toEqual([]);
  });

  test("a price edited before the category is known is range checked when the category is set", () => {
    let products = one({ category: "widget", unitPrice: "call", packPrice: null });
    products = apply(products, decide("edit", "unitPrice", "$999.00"));
    products = apply(products, decide("edit", "category", "hinge"));
    expect(products[0]?.fields.unitPrice.status).toBe("held");
    expect(published(products)).toEqual([]);
  });

  test("a range warning accepted for one category does not carry to another", () => {
    let products = one({ unitPrice: "$30.00", packPrice: null, size: "400 x 51 mm" }, ["category"]);
    products = apply(products, decide("accept", "size"));
    const asHinge = apply(products, decide("accept", "category"));
    expect(asHinge[0]?.fields.size.status).toBe("accepted");
    const asHook = apply(products, decide("edit", "category", "hook"));
    expect(asHook[0]?.fields.size.status).toBe("held");
    expect(asHook[0]?.fields.unitPrice.status).toBe("held");
    expect(published(asHook)).toEqual([]);
  });

  test("deciding the category first updates the warnings on fields still waiting", () => {
    const size = { size: "220 x 51 mm", loadRating: "20 kg", unitPrice: "$4.25", packPrice: null };
    const waiting = one(size, ["category", "size"]);
    const ranged = (p: typeof waiting) => p[0]!.fields.size.holds.filter((h) => h.check === "range");
    expect(ranged(waiting)).toEqual([]);
    const asHook = apply(waiting, decide("edit", "category", "hook"));
    expect(ranged(asHook)[0]?.reason).toContain("hook");
    expect(asHook[0]?.fields.size.status).toBe("held");
    expect(apply(asHook, decide("accept", "size"))[0]?.fields.size.rangeAcceptedFor).toBe("hook");
  });

  test("a warning that no longer applies still waits for a person, and records nothing", () => {
    const products = apply(one({ size: "260 x 51 mm" }, ["category"]), decide("edit", "category", "bracket"));
    expect(products[0]?.fields.size.status).toBe("held");
    expect(products[0]?.fields.size.holds[0]?.reason).toContain("earlier category");
    expect(apply(products, decide("accept", "size"))[0]?.fields.size.rangeAcceptedFor).toBeUndefined();
  });

  test("an edit forgets an earlier range warning", () => {
    let products = one({ unitPrice: "$999.00", packPrice: null }, ["category"]);
    products = apply(products, decide("edit", "unitPrice", "$30.00"));
    products = apply(products, decide("edit", "category", "hook"));
    expect(products[0]?.fields.unitPrice.status).toBe("held");
  });

  test("a blank quote is not a source", () => {
    const row = readRow();
    row.fields.material = { raw: "steel", quote: "  ", certainty: "clear" };
    const products = apply(buildCatalog(pages(row)), decide("accept", "material"));
    expect(published(products)[0]?.fields.material.quote).toContain("QM-0001-A");
  });

  test("a category waiting for review already limits an edit", () => {
    const products = one({ unitPrice: "call", packPrice: null }, ["category"]);
    const r = applyDecision(products, decide("edit", "unitPrice", "$999.00"));
    expect(!r.ok && r.error).toContain("outside");
  });

  test.each([
    ["quantity against the pack price", {}, ["packQuantity"], "packQuantity", "20"],
    ["a price against the pack price", { unitPrice: "call" }, [], "unitPrice", "$9.00"],
    ["a size against the second size", { size: "76 x 51", secondSize: "76 x 51 mm" }, [], "size", "90 x 51 mm"],
  ] as const)("an edit of %s needs confirmation", (_, row, unsure, field, value) => {
    const products = one(row, [...unsure]);
    const first = applyDecision(products, decide("edit", field, value));
    expect(!first.ok && first.needsConfirm).toBe(true);
    const second = applyDecision(products, { ...decide("edit", field, value), confirmed: true });
    expect(second.ok).toBe(true);
  });

  test("an edit that agrees with the pack price needs no confirmation", () => {
    expect(applyDecision(one({ unitPrice: "call" }), decide("edit", "unitPrice", "$4.25")).ok).toBe(true);
  });

  test("a value with no quote of its own publishes with the row line as its source", () => {
    const row = readRow();
    row.fields.material = { raw: "steel", quote: "", certainty: "clear" };
    const products = apply(buildCatalog(pages(row)), decide("accept", "material"));
    expect(published(products)[0]?.fields.material.quote).toContain("QM-0001-A");
  });

  test("a product with no source line at all publishes nothing", () => {
    const row = readRow();
    for (const f of FIELD_NAMES) row.fields[f] = { ...row.fields[f]!, quote: "" };
    row.packPrice = null;
    const r = applyDecision(buildCatalog(pages(row)), decide("accept", "material"));
    expect(!r.ok && r.error).toContain("no source line");
  });

  test("only one of two listings may keep a shared SKU", () => {
    const both = buildCatalog(
      pages(readRow({ sku: "A-1", name: "Mending plate" }), readRow({ sku: "A-1", name: "Flat bar", size: "90 x 51 mm" })),
    );
    const first = apply(both, decide("accept", "sku"));
    const r = applyDecision(first, { productId: "quillmarsh-9-r2", field: "sku", action: "accept" });
    expect(!r.ok && r.error).toContain("already uses");
  });

  test("saved decisions that no longer apply are reported, not forced", () => {
    const { products, refused } = applyDecisions(one({}, ["material"]), [
      decide("accept", "material"),
      decide("accept", "finish"),
    ]);
    expect(products[0]?.fields.material.status).toBe("accepted");
    expect(refused).toHaveLength(1);
  });
});
