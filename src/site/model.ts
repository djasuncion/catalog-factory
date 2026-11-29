import { type Description, describeProduct } from "../core/claims";
import type { Product } from "../core/cross";
import { type Decision, type PublishedProduct, applyDecisions, buildCatalog, published } from "../core/pipeline";
import { FIELD_NAMES } from "../core/schema";
import type { DescribeRun } from "../pipeline/describe";
import type { ReadRun } from "../pipeline/run";

export type Run = { read: ReadRun; describe: DescribeRun };

export type Base = {
  products: Product[];
  // What each description was written from: values the checks alone accepted.
  written: Map<string, { sentences: Description; values: PublishedProduct["values"] }>;
};

export function buildBase(runs: Run[]): Base {
  // Each set is checked on its own, so adding a set never changes another's results.
  const products = runs.flatMap((r) => buildCatalog(r.read.pages));
  const values = new Map(published(products).map((p) => [p.id, p.values]));
  const written: Base["written"] = new Map();
  for (const saved of runs.flatMap((r) => r.describe.products)) {
    const from = values.get(saved.id);
    if (from) written.set(saved.id, { sentences: saved.sentences, values: from });
  }
  return { products, written };
}

export type ShopProduct = PublishedProduct & { description: Description; descriptionSource: "ai" | "template" };

export function buildShop(base: Base, decisions: Decision[]) {
  const { products, refused } = applyDecisions(base.products, decisions);
  const shop: ShopProduct[] = published(products).map((product) => {
    const saved = base.written.get(product.id);
    // No live AI runs here, so a changed fact means the plain template.
    const unchanged = saved?.sentences.every((s) =>
      s.fields.every((f) => JSON.stringify(saved.values[f]) === JSON.stringify(product.values[f])),
    );
    const { sentences, source } = describeProduct(product.values, unchanged ? saved?.sentences : undefined);
    return { ...product, description: sentences, descriptionSource: source };
  });
  const waiting = products.filter((p) => FIELD_NAMES.some((f) => p.fields[f].status === "held"));
  // A rejected required value leaves nothing to decide, but the product must not silently vanish.
  const inShop = new Set(shop.map((p) => p.id));
  const removed = products.filter((p) => !inShop.has(p.id) && !waiting.includes(p));
  return { products, shop, waiting, removed, refused };
}
