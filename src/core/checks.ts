import type { z } from "zod";
import { LIMITS, SIZE_TOLERANCE_UM } from "./limits";
import {
  type Parsed,
  parseCategory,
  parseLoad,
  parseMoney,
  parseQuantity,
  parseSize,
  parseText,
  squash,
} from "./normalize";
import { FIELD_NAMES, type FieldName, type FieldValue, type FieldValues, REQUIRED_FIELDS, type readRowSchema } from "./schema";

export type ReadRow = z.infer<typeof readRowSchema>;
export type CheckName =
  | "quote"
  | "required"
  | "price"
  | "unit"
  | "range"
  | "duplicate"
  | "conflict"
  | "certainty";
export type Hold = { check: CheckName; reason: string };

export type FieldResult = {
  supplier: string;
  page: string;
  quote: string;
  raw: string;
  value: FieldValue | null;
  certainty: "clear" | "unsure";
  status: "accepted" | "held" | "absent";
  holds: Hold[];
  decidedBy?: "person";
  // The category whose range warning a person saw when accepting this exact value.
  rangeAcceptedFor?: string;
};
export type RowResult = Record<FieldName, FieldResult>;

export const PARSERS: { [F in FieldName]: (raw: string) => Parsed<FieldValues[F]> } = {
  sku: parseText,
  name: parseText,
  category: parseCategory,
  material: parseText,
  finish: parseText,
  size: parseSize,
  packQuantity: parseQuantity,
  unitPrice: parseMoney,
  loadRating: parseLoad,
};

export function hold(field: FieldResult, check: CheckName, reason: string): void {
  field.holds.push({ check, reason });
  field.status = "held";
}

const cellsOf = (quote: string) =>
  squash(quote)
    .split("|")
    .map((c) => c.trim())
    .filter((c) => c !== "");

// The printed value must be a whole table cell. A size may also be the first part of a cell like "A (B)".
export function quoteHolds(field: FieldName, raw: string, quote: string): boolean {
  const wanted = squash(raw).toLowerCase();
  return cellsOf(quote.toLowerCase()).some((c) => c === wanted || (field === "size" && c.startsWith(`${wanted} (`)));
}

// The bracketed size printed after the first one, whether or not the reader reported it.
function bracketedSize(raw: string, quote: string): string | null {
  const start = `${squash(raw).toLowerCase()} (`;
  const found = cellsOf(quote).find((c) => c.toLowerCase().startsWith(start) && c.endsWith(")"));
  return found ? found.slice(start.length, -1) : null;
}

export const sizesAgree = (a: readonly number[], b: readonly number[]) =>
  a.every((n, i) => Math.abs(n - (b[i] ?? 0)) <= SIZE_TOLERANCE_UM);

export function rangeProblem(
  field: FieldName,
  value: FieldValue,
  category: FieldValues["category"] | null,
): string | null {
  if (!category) return null;
  const limits = LIMITS[category];
  const outside = (n: number, [min, max]: readonly [number, number]) => n < min || n > max;
  if (field === "size" && (value as FieldValues["size"]).some((n) => outside(n, limits.size))) {
    return `A dimension is outside ${limits.size[0] / 1000} to ${limits.size[1] / 1000} mm for a ${category}`;
  }
  if (field === "loadRating" && outside(value as number, limits.load)) {
    return `The load is outside ${limits.load[0] / 1000} to ${limits.load[1] / 1000} kg for a ${category}`;
  }
  if (field === "unitPrice" && outside(value as number, limits.price)) {
    const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
    return `The price is outside ${dollars(limits.price[0])} to ${dollars(limits.price[1])} for a ${category}`;
  }
  return null;
}

function checkCell(row: ReadRow, field: FieldName, supplier: string, page: string): FieldResult {
  const cell = row.fields[field];
  const result: FieldResult = {
    supplier,
    page,
    quote: cell?.quote ?? "",
    raw: cell?.raw ?? "",
    value: null,
    certainty: cell?.certainty ?? "clear",
    status: "absent",
    holds: [],
  };
  if (!cell || !squash(cell.raw)) {
    if (REQUIRED_FIELDS.includes(field)) hold(result, "required", "The source does not give this required value");
    return result;
  }
  result.status = "accepted";
  const parsed = PARSERS[field](cell.raw);
  if (parsed.ok) result.value = parsed.value;
  else hold(result, parsed.problem === "format" ? "required" : parsed.problem, parsed.reason);
  if (!quoteHolds(field, cell.raw, cell.quote)) hold(result, "quote", "The value is not in the line quoted from the source");
  if (cell.certainty === "unsure") hold(result, "certainty", "The reader was not sure of this value");
  return result;
}

function checkPackPrice(row: ReadRow, fields: RowResult): void {
  const printed = row.packPrice?.raw;
  const unit = fields.unitPrice.value as number | null;
  const quantity = fields.packQuantity.value as number | null;
  if (!printed || !squash(printed) || unit === null || quantity === null) return;
  const pack = parseMoney(printed);
  if (!pack.ok) hold(fields.unitPrice, "price", `The printed pack price cannot be read: ${pack.reason}`);
  else if (pack.value !== unit * quantity) {
    hold(fields.unitPrice, "price", `The pack price ${printed} is not ${quantity} x ${fields.unitPrice.raw}`);
  }
}

export const secondSizeOf = (row: ReadRow, size: FieldResult): string | null =>
  row.secondSize?.raw || bracketedSize(size.raw, size.quote);

function checkSecondSize(row: ReadRow, fields: RowResult): void {
  const printed = secondSizeOf(row, fields.size);
  const size = fields.size.value as FieldValues["size"] | null;
  if (!printed || !squash(printed) || size === null) return;
  const second = parseSize(printed);
  if (!second.ok) hold(fields.size, "unit", `The second printed size cannot be read: ${second.reason}`);
  else if (!sizesAgree(size, second.value)) {
    hold(fields.size, "unit", `The two printed sizes, ${fields.size.raw} and ${printed}, differ by more than 1 mm`);
  }
}

// Checks that need one row only. Duplicate and Conflict compare rows and live in cross.ts.
export function checkRow(row: ReadRow, supplier: string, page: string): RowResult {
  const fields = Object.fromEntries(FIELD_NAMES.map((f) => [f, checkCell(row, f, supplier, page)])) as RowResult;
  checkPackPrice(row, fields);
  checkSecondSize(row, fields);
  const category = fields.category.value as FieldValues["category"] | null;
  for (const name of ["size", "loadRating", "unitPrice"] as const) {
    const field = fields[name];
    const problem = field.value === null ? null : rangeProblem(name, field.value, category);
    if (problem) hold(field, "range", problem);
  }
  return fields;
}
