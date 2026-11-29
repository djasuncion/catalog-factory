import { CATEGORIES } from "./schema";

export type Problem = "price" | "unit" | "format";
export type Parsed<T> = { ok: true; value: T } | { ok: false; problem: Problem; reason: string };

const ok = <T>(value: T): Parsed<T> => ({ ok: true, value });
const bad = (problem: Problem, reason: string): Parsed<never> => ({ ok: false, problem, reason });

export const squash = (raw: string) => raw.replace(/\s+/g, " ").trim();

export function parseMoney(raw: string): Parsed<number> {
  const text = squash(raw).replace(/^\$ ?/, "");
  // "1,200" alone could be a thousand or a decimal comma, so thousands need cents.
  const grouped = /^([1-9]\d{0,2}(?:,\d{3})+)\.(\d{2})$/.exec(text);
  const plain = /^(\d+)(?:[.,](\d{2}))?$/.exec(text);
  const match = grouped ?? plain;
  if (!match) return bad("price", `"${raw}" is not a price in dollars`);
  const cents = Number(match[1]?.replace(/,/g, "")) * 100 + Number(match[2] ?? 0);
  return cents > 0 ? ok(cents) : bad("price", "The price is zero");
}

// "5", "4,5", "3/4" or "1 1/4". Three digits after a comma or dot could mean thousands.
function parseNumber(text: string): number | null {
  const fraction = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
  if (fraction) {
    const bottom = Number(fraction[3]);
    const top = Number(fraction[2]);
    // "11/4" is most likely "1 1/4" with a lost space.
    return top >= bottom ? null : Number(fraction[1] ?? 0) + top / bottom;
  }
  return /^\d+(?:[.,]\d{1,2})?$/.test(text) ? Number(text.replace(",", ".")) : null;
}

const LENGTH_UM: Record<string, number> = { mm: 1000, cm: 10000, in: 25400, '"': 25400 };

export function parseSize(raw: string): Parsed<[number, number]> {
  const parts = squash(raw).toLowerCase().split(/ ?[x×] ?/);
  if (parts.length !== 2) return bad("unit", `"${raw}" is not two dimensions`);
  const split = parts.map((p) => /^([\d.,/ ]+?) ?(mm|cm|in|")?$/.exec(p));
  const [first, second] = split;
  if (!first || !second) return bad("unit", `"${raw}" has an unknown unit or number`);
  const unit = second[2];
  if (!unit) return bad("unit", `"${raw}" has no unit`);
  if (first[2] && first[2] !== unit) return bad("unit", `"${raw}" mixes units`);
  const um = [first[1], second[1]].map((n) => {
    const number = parseNumber(n ?? "");
    return number === null ? 0 : Math.round(number * (LENGTH_UM[unit] ?? 0));
  });
  const [a = 0, b = 0] = um;
  return a > 0 && b > 0 ? ok([a, b]) : bad("unit", `"${raw}" has a number that cannot be read`);
}

export function parseLoad(raw: string): Parsed<number> {
  const match = /^([\d.,/ ]+?) ?(kg|g)$/.exec(squash(raw).toLowerCase());
  const number = match ? parseNumber(match[1] ?? "") : null;
  if (!match || number === null) return bad("unit", `"${raw}" is not a load in kg or g`);
  const exact = number * (match[2] === "kg" ? 1000 : 1);
  const grams = Math.round(exact);
  if (Math.abs(exact - grams) > 1e-6) return bad("unit", `"${raw}" is not a whole number of grams`);
  return grams > 0 ? ok(grams) : bad("unit", "The load is zero");
}

export function parseQuantity(raw: string): Parsed<number> {
  const text = squash(raw);
  return /^[1-9]\d{0,4}$/.test(text) ? ok(Number(text)) : bad("format", `"${raw}" is not a whole quantity`);
}

export function parseCategory(raw: string): Parsed<(typeof CATEGORIES)[number]> {
  const word = squash(raw).toLowerCase().replace(/s$/, "");
  const found = CATEGORIES.find((c) => c === word);
  return found ? ok(found) : bad("format", `"${raw}" is not a known category`);
}

export function parseText(raw: string): Parsed<string> {
  const text = squash(raw);
  return text ? ok(text) : bad("format", "The text is empty");
}
