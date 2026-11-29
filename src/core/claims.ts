import { formatLoad, formatPrice, formatSize } from "./format";
import { CATEGORIES, type FieldName, type FieldValues } from "./schema";

export type Sentence = { text: string; fields: FieldName[] };
export type Description = Sentence[];

const set = (list: string) => new Set(list.split(" "));

const MATERIALS = set(
  "steel stainless brass iron zinc alloy aluminum aluminium bronze copper chrome nickel metal plastic nylon rubber wood wooden timber oak leather ceramic glass titanium",
);
const FINISHES = set(
  "polished black chrome brushed antique white satin galvanized galvanised grey gray plated plating matte matt gloss glossy painted powder coated coating lacquered anodized anodised silver gold golden bronze brass zinc nickel red blue green",
);
// Marketing, performance and contents claims that no source field can support.
const CLAIMS = set(
  "best better finest great premium quality durable durability sturdy strong stronger strongest robust tough rugged reliable rust rustproof rustfree waterproof weatherproof corrosion resistant resistance proof lifetime guarantee guaranteed warranty safe safety secure certified approved tested outdoor outdoors indoor indoors exterior interior marine easy easily simple quick effortless perfect ideal suitable suited versatile lasting longlasting unbreakable professional superior elegant stylish beautiful attractive modern classic smooth quiet silent lightweight heavy duty included includes including screws screw fixings fittings hardware kit free cheap affordable value new popular exclusive genuine authentic solid hollow handmade recycled",
);
const NUMBER_WORDS: Record<string, number> = {
  one: 1, single: 1, two: 2, pair: 2, pairs: 2, double: 2, twin: 2, three: 3, triple: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, twenty: 20, hundred: 100,
};
const UNITS: Record<string, { field: FieldName; written: string }> = {};
for (const [field, words] of [
  ["size", "mm cm m metre metres meter meters millimetre millimetres millimeter millimeters centimetre centimeters inch inches ft foot feet"],
  ["loadRating", "kg g kilo kilos kilogram kilograms gram grams lb lbs pound pounds ton tonne"],
  ["unitPrice", "dollar dollars cent cents usd eur euro euros"],
] as const) {
  for (const word of words.split(" ")) UNITS[word] = { field, written: word };
}

const singular = (word: string) => (word.length > 3 ? word.replace(/s$/, "") : word);
const wordsOf = (text: string) => text.toLowerCase().replace(/-/g, " ").match(/[a-z]+/g) ?? [];
const numbersOf = (text: string) => (text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

// How each listed value may be written. Its words and numbers are the only facts a sentence may use.
function written(field: FieldName, values: Partial<FieldValues>): string {
  const value = values[field];
  if (value === undefined) return "";
  if (field === "size") return formatSize(value as FieldValues["size"]);
  if (field === "unitPrice") return formatPrice(value as number);
  if (field === "loadRating") return formatLoad(value as number);
  return String(value);
}

function sentenceProblem({ text, fields }: Sentence, values: Partial<FieldValues>): string | null {
  if (!fields.length) return "A sentence lists no field";
  const missing = fields.find((f) => values[f] === undefined);
  if (missing) return `A sentence uses ${missing}, which this product does not publish`;
  if (/[.!?]\s+\S/.test(text.trim())) return "Each entry must be one sentence";

  const facts = fields.map((f) => written(f, values)).join(" | ");
  const factWords = new Set(wordsOf(facts).map(singular));
  const factNumbers = new Set(numbersOf(facts));
  const plain = text.replace(/(\d),(?=\d{3})/g, "$1");

  const wrongNumber = numbersOf(plain).find((n) => !factNumbers.has(n));
  if (wrongNumber !== undefined) return `The number ${wrongNumber} is not in the listed fields`;
  if (plain.includes("$") && !fields.includes("unitPrice")) return "A price without the price field";
  if (/\d\s*(["″”]|')/.test(plain)) return "A unit the listed fields do not use";
  if (/%|°/.test(plain)) return "A unit the listed fields do not use";

  for (const word of wordsOf(plain)) {
    const stem = singular(word);
    const known = factWords.has(stem);
    const number = NUMBER_WORDS[word];
    if (number !== undefined && !known && !factNumbers.has(number)) return `"${word}" is a number not in the listed fields`;
    const unit = UNITS[word];
    // The unit has to be the very one the listed value is written in.
    if (unit && !known && !(unit.field === "unitPrice" && fields.includes("unitPrice"))) {
      return `"${word}" is a unit not in the listed fields`;
    }
    if ((MATERIALS.has(word) || FINISHES.has(word)) && !known) return `"${word}" is a material or finish not in the listed fields`;
    if (CATEGORIES.some((c) => c === stem) && !known) return `"${word}" is a category not in the listed fields`;
    if ((CLAIMS.has(word) || CLAIMS.has(stem)) && !known) return `"${word}" is a claim the source cannot support`;
  }
  return null;
}

export function descriptionProblem(description: Description, values: Partial<FieldValues>): string | null {
  if (!description.length) return "The description is empty";
  if (description.length > 2) return "A description has at most 2 sentences";
  for (const sentence of description) {
    const problem = sentenceProblem(sentence, values);
    if (problem) return problem;
  }
  return null;
}

export function templateDescription(values: Partial<FieldValues>): Description {
  const first: FieldName[] = ["name", "material", "size"];
  const finish = values.finish === undefined ? "" : `, ${values.finish} finish`;
  if (finish) first.push("finish");
  return [
    { text: `${values.name}: ${values.material}${finish}, ${written("size", values)}.`, fields: first },
    { text: `Pack quantity ${values.packQuantity}.`, fields: ["packQuantity"] },
  ];
}

export function describeProduct(values: Partial<FieldValues>, saved: Description | undefined) {
  return saved && descriptionProblem(saved, values) === null
    ? { sentences: saved, source: "ai" as const }
    : { sentences: templateDescription(values), source: "template" as const };
}
