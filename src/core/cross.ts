import { type FieldResult, PARSERS, type RowResult, hold, sizesAgree } from "./checks";
import { parseMoney, squash } from "./normalize";
import { FIELD_NAMES, type FieldName, type FieldValue } from "./schema";

export type Product = {
  id: string;
  supplier: string;
  fields: RowResult;
  // Printed values used only by checks, including checks on a person's edit.
  packPrice: string | null;
  secondSize: string | null;
};
export type Note = {
  supplier: string;
  page: string;
  quote: string;
  skus: string[];
  field: FieldName | "packPrice" | null;
  raw: string | null;
};

export const normalizeSku = (sku: string) => sku.toUpperCase().replace(/[^A-Z0-9]/g, "");

// "hinge" and "hinges" count as one word.
const words = (name: string) =>
  new Set((name.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)));

export function similarNames(a: string, b: string): boolean {
  const first = words(a);
  const second = words(b);
  const shared = [...first].filter((w) => second.has(w)).length;
  const all = new Set([...first, ...second]).size;
  return all > 0 && shared / all >= 0.5;
}

export function sameValue(field: FieldName, a: FieldValue | null, b: FieldValue | null): boolean {
  if (a === null || b === null) return a === b;
  if (field === "size") return sizesAgree(a as number[], b as number[]);
  if (typeof a === "string") return squash(a).toLowerCase() === squash(String(b)).toLowerCase();
  return a === b;
}

const bothGiven = (field: FieldName, a: FieldResult, b: FieldResult) =>
  a.value !== null && b.value !== null && sameValue(field, a.value, b.value);

function lookAlike(a: Product, b: Product): boolean {
  const sku = (p: Product) => normalizeSku(p.fields.sku.raw);
  if (sku(a) && sku(a) === sku(b)) return true;
  const bothWithoutFinish = a.fields.finish.status === "absent" && b.fields.finish.status === "absent";
  return (
    (["category", "material", "size"] as const).every((f) => bothGiven(f, a.fields[f], b.fields[f])) &&
    (bothWithoutFinish || bothGiven("finish", a.fields.finish, b.fields.finish)) &&
    similarNames(a.fields.name.raw, b.fields.name.raw)
  );
}

// One SKU under one name is a single product listed twice, so values that differ are in conflict.
function holdDisagreements(a: Product, b: Product): void {
  const sku = (p: Product) => normalizeSku(p.fields.sku.raw);
  if (!sku(a) || sku(a) !== sku(b) || !similarNames(a.fields.name.raw, b.fields.name.raw)) return;
  for (const field of FIELD_NAMES) {
    if (field === "sku" || field === "name") continue;
    const [x, y] = [a.fields[field], b.fields[field]];
    if (x.value === null || y.value === null || sameValue(field, x.value, y.value)) continue;
    const reason = `The same product is listed twice with ${x.raw} and ${y.raw}`;
    hold(x, "conflict", reason);
    hold(y, "conflict", reason);
  }
}

export function checkDuplicates(products: Product[]): void {
  products.forEach((a, i) => {
    for (const b of products.slice(i + 1)) {
      if (!lookAlike(a, b)) continue;
      holdDisagreements(a, b);
      for (const [one, other] of [
        [a, b],
        [b, a],
      ] as const) {
        const reason = `Looks like the same product as ${other.fields.sku.raw} (${other.fields.name.raw})`;
        for (const f of ["sku", "name"] as const) {
          if (!one.fields[f].holds.some((h) => h.check === "duplicate")) hold(one.fields[f], "duplicate", reason);
        }
      }
    }
  });
}

export function checkConflicts(products: Product[], notes: Note[]): void {
  for (const note of notes) {
    if (!note.field || !note.raw) continue;
    const named = new Set(note.skus.map(normalizeSku));
    for (const p of products) {
      if (p.supplier !== note.supplier || !named.has(normalizeSku(p.fields.sku.raw))) continue;
      const reason = `A note on ${note.page} disagrees: "${note.quote}"`;
      if (note.field === "packPrice") {
        const stated = parseMoney(note.raw);
        const printed = p.packPrice ? parseMoney(p.packPrice) : null;
        const unit = p.fields.unitPrice.value as number | null;
        const quantity = p.fields.packQuantity.value as number | null;
        // Without a printed pack price, the row implies unit price times quantity.
        const expected = printed ? (printed.ok ? printed.value : null) : unit !== null && quantity !== null ? unit * quantity : null;
        if (!stated.ok || stated.value !== expected) hold(p.fields.unitPrice, "conflict", reason);
        continue;
      }
      const field = p.fields[note.field];
      const stated = PARSERS[note.field](note.raw);
      if (!stated.ok || !sameValue(note.field, field.value, stated.value)) hold(field, "conflict", reason);
    }
  }
}
