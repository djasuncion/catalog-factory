import type { FieldName, FieldValue, FieldValues } from "./schema";

const trim = (n: number) => String(Math.round(n * 1000) / 1000);

export const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const formatSize = ([a, b]: FieldValues["size"]) => `${trim(a / 1000)} x ${trim(b / 1000)} mm`;
export const formatLoad = (grams: number) => (grams < 1000 ? `${grams} g` : `${trim(grams / 1000)} kg`);

export function formatValue(field: FieldName, value: FieldValue): string {
  if (field === "size") return formatSize(value as FieldValues["size"]);
  if (field === "unitPrice") return formatPrice(value as number);
  if (field === "loadRating") return formatLoad(value as number);
  return String(value);
}

export const FIELD_LABELS: Record<FieldName, string> = {
  sku: "Supplier SKU",
  name: "Name",
  category: "Category",
  material: "Material",
  finish: "Finish",
  size: "Size",
  packQuantity: "Pack quantity",
  unitPrice: "Unit price",
  loadRating: "Load rating",
};
