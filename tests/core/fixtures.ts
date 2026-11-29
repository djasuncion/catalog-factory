import type { ReadRow } from "../../src/core/checks";
import { FIELD_NAMES, type FieldName } from "../../src/core/schema";

const DEFAULTS: Record<FieldName, string> = {
  sku: "QM-0001-A",
  name: "Test hinge",
  category: "hinge",
  material: "steel",
  finish: "zinc",
  size: "76 x 51 mm",
  packQuantity: "2",
  unitPrice: "$4.25",
  loadRating: "20 kg",
};

type Cells = Partial<Record<FieldName | "packPrice" | "secondSize", string | null>>;

export function readRow(changes: Cells = {}, unsure: FieldName[] = []): ReadRow {
  const raws = { ...DEFAULTS, packPrice: "$8.50", secondSize: null, ...changes };
  const quote = [...FIELD_NAMES, "packPrice" as const].map((f) => raws[f] ?? "").join(" | ");
  const cell = (raw: string | null, certainty: "clear" | "unsure" = "clear") =>
    raw === null ? null : { raw, quote, certainty };
  const fields = Object.fromEntries(
    FIELD_NAMES.map((f) => [f, cell(raws[f], unsure.includes(f) ? "unsure" : "clear")]),
  ) as ReadRow["fields"];
  const second = raws.secondSize;
  return {
    fields,
    packPrice: cell(raws.packPrice),
    secondSize: second === null ? null : { raw: second, quote: `${raws.size} (${second})`, certainty: "clear" },
  };
}
