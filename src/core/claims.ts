import { formatLoad, formatPrice, formatSize } from "./format";
import { CATEGORIES, type FieldName, type FieldValues } from "./schema";

export type Sentence = { text: string; fields: FieldName[] };
export type Description = Sentence[];

const set = (list: string) => new Set(list.split(" "));

const MATERIALS = set(
  "steel stainless brass iron zinc alloy aluminum aluminium bronze copper chrome nickel metal plastic nylon rubber wood wooden timber oak pine bamboo leather ceramic porcelain glass crystal titanium pvc resin acrylic pewter tin lead",
);
const FINISHES = set(
  "polished black chrome brushed antique white satin galvanized galvanised grey gray plated plating matte matt gloss glossy painted powder coated coating lacquered anodized anodised silver gold golden bronze brass zinc nickel chromed red blue green yellow orange purple pink brown beige cream ivory enamel enamelled varnished waxed oiled stained plain natural",
);
// Marketing, performance and contents claims that no source field can support.
const CLAIMS = set(
  "best better finest great premium quality durable durability sturdy strong stronger strongest robust tough rugged reliable rust rustproof rustfree waterproof weatherproof corrosion resistant resistance proof lifetime guarantee guaranteed warranty safe safety secure certified approved tested outdoor outdoors indoor indoors exterior interior marine easy easily simple quick effortless perfect ideal suitable suited versatile lasting longlasting unbreakable professional superior elegant stylish beautiful attractive modern classic smooth quiet silent lightweight heavy duty included includes including screws screw fixings fittings hardware kit free cheap affordable value new popular exclusive genuine authentic solid hollow handmade recycled rustless bestselling bestseller seller unmatched trusted everyday long wear scratch stain fire food eco friendly",
);
const NUMBER_WORDS: Record<string, number> = {
  one: 1, single: 1, two: 2, pair: 2, pairs: 2, double: 2, twin: 2, three: 3, triple: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
  fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000, half: 0.5, quarter: 0.25,
};
const UNITS: Record<string, { field: FieldName; written: string }> = {};
for (const [field, words] of [
  ["size", "mm cm m metre metres meter meters millimetre millimetres millimeter millimeters centimetre centimetres centimeter centimeters inch inches ins ft foot feet yard yards yd yds"],
  ["loadRating", "kg kgs g kilo kilos kilogram kilograms gram grams lb lbs pound pounds oz ounce ounces ton tons tonne tonnes newton newtons"],
  ["unitPrice", "dollar dollars cent cents usd eur euro euros gbp sterling pence penny"],
] as const) {
  for (const word of words.split(" ")) UNITS[word] = { field, written: word };
}
// Prices are written with "$", so these are the only money words that agree with them.
const DOLLAR_WORDS = new Set(["dollar", "dollars"]);

// A number written next to a unit, or after "pack of", has to be that field's own number.
function misplacedNumber(text: string, values: Partial<FieldValues>): string | null {
  const own = (field: FieldName) => new Set(numbersOf(written(field, values)));
  const claims: [RegExp, FieldName][] = [
    [/((?:\d+(?:\.\d+)?\s*(?:x|×|by)\s*)*\d+(?:\.\d+)?)\s*mm\b/gi, "size"],
    [/(\d+(?:\.\d+)?)\s*k?g\b/gi, "loadRating"],
    [/\$\s*(\d+(?:\.\d+)?)/g, "unitPrice"],
    [/\bpack(?: quantity)?(?: of| is)?\s+(\d+)/gi, "packQuantity"],
  ];
  for (const [pattern, field] of claims) {
    for (const match of text.matchAll(pattern)) {
      const allowed = own(field);
      if (numbersOf(match[1] ?? "").some((n) => !allowed.has(n))) return `"${match[0]}" does not match the ${field} value`;
    }
  }
  return null;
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
  if (/%|°|€|£|¢|¥/.test(plain)) return "A unit the listed fields do not use";
  if (/[½¼¾⅓⅔⅛]/.test(plain)) return "A number the listed fields do not use";
  // "in" is also an English word, so only a number followed by it at a break means inches.
  if (/\d\s*in(?:\.|(?=\s*(?:[,;)]|$)))/i.test(plain)) return "Inches are not the unit of the listed fields";
  const misplaced = misplacedNumber(plain, values);
  if (misplaced) return misplaced;

  for (const word of wordsOf(plain)) {
    const stem = singular(word);
    const known = factWords.has(stem);
    const number = NUMBER_WORDS[word];
    if (number !== undefined && !known && !factNumbers.has(number)) return `"${word}" is a number not in the listed fields`;
    const unit = UNITS[word] ?? UNITS[stem];
    // The unit has to be the very one the listed value is written in.
    if (unit && !factWords.has(word) && !(DOLLAR_WORDS.has(word) && fields.includes("unitPrice"))) {
      return `"${word}" is a unit not in the listed fields`;
    }
    if ([word, stem].some((w) => MATERIALS.has(w) || FINISHES.has(w)) && !known) {
      return `"${word}" is a material or finish not in the listed fields`;
    }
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
