import type { Product } from "./cross";
import { squash } from "./normalize";
import { type AnswerKey, FIELD_NAMES, type FieldName, type FieldValue } from "./schema";

export type Tally = { right: number; wrong: number; blank: number; total: number };
export type Score = {
  all: Tally;
  clean: { right: number; held: number; total: number };
  planted: { held: number; total: number };
  wrongPrices: number;
  invented: number;
  extraRows: number;
  byField: Record<FieldName, Tally>;
  bySupplier: Record<string, Tally>;
};

type KeyProduct = AnswerKey["products"][number];
type Outcome = "right" | "wrong" | "blank";

const comparable = (value: unknown) =>
  typeof value === "string" ? squash(value).toLowerCase() : JSON.stringify(value);
const same = (expected: unknown, value: FieldValue | null) => comparable(expected) === comparable(value);

function judge(expected: unknown, field: Product["fields"][FieldName] | undefined): Outcome {
  if (!field || field.status === "held") return "blank";
  if (field.status === "absent") return expected === "absent" ? "right" : "blank";
  if (expected === "absent" || expected === "hold") return "wrong";
  return same(expected, field.value) ? "right" : "wrong";
}

// A row is the same product if its SKU or name agrees, or most of the values the key gives do.
// A shared material or category alone must never earn a missed product credit for a held field.
function isSameProduct(expected: KeyProduct, product: Product, agreement: number): boolean {
  const agrees = (f: FieldName) => same(expected.fields[f].expected, product.fields[f].value);
  if (agrees("sku") && product.fields.sku.value !== null) return true;
  if (agrees("name") && product.fields.name.value !== null) return true;
  const given = FIELD_NAMES.filter((f) => !["hold", "absent"].includes(expected.fields[f].expected as string));
  return agreement * 2 > given.length;
}

// The key has no row numbers, so each key product takes the row on its page that agrees with it most.
function matchRows(key: AnswerKey, products: Product[]): Map<KeyProduct, Product> {
  const pairs = key.products.flatMap((expected) =>
    products
      .filter((p) => p.fields.sku.page === expected.fields.sku.page)
      .map((product) => ({
        expected,
        product,
        agreement: FIELD_NAMES.filter(
          (f) => product.fields[f].value !== null && same(expected.fields[f].expected, product.fields[f].value),
        ).length,
      })),
  );
  const matches = new Map<KeyProduct, Product>();
  const used = new Set<Product>();
  for (const { expected, product, agreement } of pairs.sort((a, b) => b.agreement - a.agreement)) {
    if (!isSameProduct(expected, product, agreement) || matches.has(expected) || used.has(product)) continue;
    matches.set(expected, product);
    used.add(product);
  }
  return matches;
}

const tally = (): Tally => ({ right: 0, wrong: 0, blank: 0, total: 0 });
const count = (t: Tally, outcome: Outcome) => {
  t[outcome] += 1;
  t.total += 1;
};

export function scoreCatalog(key: AnswerKey, products: Product[]): Score {
  const score: Score = {
    all: tally(),
    clean: { right: 0, held: 0, total: 0 },
    planted: { held: 0, total: 0 },
    wrongPrices: 0,
    invented: 0,
    extraRows: 0,
    byField: Object.fromEntries(FIELD_NAMES.map((f) => [f, tally()])) as Record<FieldName, Tally>,
    bySupplier: {},
  };
  const matches = matchRows(key, products);
  for (const expected of key.products) {
    const product = matches.get(expected);
    const supplier = (score.bySupplier[expected.supplier] ??= tally());
    for (const name of FIELD_NAMES) {
      const entry = expected.fields[name];
      const field = product?.fields[name];
      const outcome = judge(entry.expected, field);
      for (const t of [score.all, score.byField[name], supplier]) count(t, outcome);
      if (entry.planted === null) {
        score.clean.total += 1;
        if (outcome === "right") score.clean.right += 1;
        if (field?.status === "held") score.clean.held += 1;
      } else {
        score.planted.total += 1;
        if (field?.status === "held") score.planted.held += 1;
      }
      if (name === "unitPrice" && outcome === "wrong") score.wrongPrices += 1;
    }
  }
  const matched = new Set(matches.values());
  for (const extra of products.filter((p) => !matched.has(p))) {
    score.extraRows += 1;
    const shown = FIELD_NAMES.filter((f) => extra.fields[f].status === "accepted");
    score.invented += shown.length;
    score.all.wrong += shown.length;
    if (shown.includes("unitPrice")) score.wrongPrices += 1;
  }
  return score;
}

export type Mark = { id: string; label: string; count: number; of: number | null; limit: string; pass: boolean };

export function passMarks(s: Score): Mark[] {
  // Whole-number comparisons, so a result exactly on a limit is never lost to rounding.
  const atLeast = (n: number, of: number, percent: number) => of > 0 && n * 100 >= percent * of;
  const atMost = (n: number, of: number, percent: number) => of > 0 && n * 100 <= percent * of;
  return [
    { id: "right", label: "Right, over clean fields", count: s.clean.right, of: s.clean.total, limit: "at least 90%", pass: atLeast(s.clean.right, s.clean.total, 90) },
    { id: "wrong", label: "Wrong, over all fields", count: s.all.wrong, of: s.all.total, limit: "at most 2%", pass: atMost(s.all.wrong, s.all.total, 2) },
    { id: "wrongPrices", label: "Wrong prices published", count: s.wrongPrices, of: null, limit: "0", pass: s.wrongPrices === 0 },
    { id: "plantedHeld", label: "Planted problems held", count: s.planted.held, of: s.planted.total, limit: "at least 95%", pass: atLeast(s.planted.held, s.planted.total, 95) },
    { id: "cleanHeld", label: "Clean fields wrongly held", count: s.clean.held, of: s.clean.total, limit: "at most 10%", pass: atMost(s.clean.held, s.clean.total, 10) },
  ];
}
