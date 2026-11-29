import { formatLoad, formatPrice, formatSize } from "./format";
import type { FieldName, FieldValues } from "./schema";

export type Sentence = { text: string; fields: FieldName[] };
export type Description = Sentence[];

// An allowlist: a list of banned words can never cover every claim. Besides these plain words,
// a sentence may use only the words of the values it lists.
const PLAIN_WORDS = new Set(
  "a an and are as at be by each holds for has have in is it its of on or that the this to with size sized sizes measures measuring measure dimensions pack packs packed quantity piece pieces sold supplied comes contains made finish finished material supplier product item".split(
    " ",
  ),
);
// Spelled numbers may only restate the pack quantity.
const NUMBER_WORDS: Record<string, number> = {
  one: 1, single: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12,
};

const singular = (word: string) => (word.length > 3 ? word.replace(/s$/, "") : word);
const wordsOf = (text: string) => text.toLowerCase().match(/[a-z]+/g) ?? [];

// How each listed value may be written.
function written(field: FieldName, values: Partial<FieldValues>): string {
  const value = values[field];
  if (value === undefined) return "";
  if (field === "size") return formatSize(value as FieldValues["size"]);
  if (field === "unitPrice") return formatPrice(value as number);
  if (field === "loadRating") return formatLoad(value as number);
  return String(value);
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// The value as a whole phrase: not the tail of a longer number or word, nor the start of a longer number.
const phrase = (text: string) => new RegExp(`(?<![A-Za-z0-9.])${escape(text)}(?![0-9]|\\.[0-9])`, "gi");

// The words are allowed, but these arrangements of them say something no value does.
function meaningProblem(text: string, values: Partial<FieldValues>): string | null {
  const lower = text.toLowerCase();
  if (/\bsize of (the |a |each )?pack\b|\bpack (size|measures)\b/.test(lower)) return "The size is of the item, not the pack";
  for (const field of ["material", "finish", "size"] as const) {
    const own = written(field, values).toLowerCase();
    for (const match of lower.matchAll(new RegExp(`\\b${field} is (?:an? )?`, "g"))) {
      if (!own || !lower.slice(match.index + match[0].length).startsWith(own)) return `The ${field} is given as something else`;
    }
  }
  const { material, finish } = values;
  if (material && lower.includes(`${material.toLowerCase()} finish`) && !finish?.toLowerCase().includes(material.toLowerCase())) {
    return "The material is described as the finish";
  }
  if (finish && lower.includes(`made of ${finish.toLowerCase()}`) && !material?.toLowerCase().includes(finish.toLowerCase())) {
    return "The finish is described as the material";
  }
  return null;
}

// The source does not say what a load or price applies to, so a sentence that states one may hold
// nothing but fixed clauses, such as "Pack quantity is 2 and load rating is 20 kg."
function figuresProblem(text: string, fields: FieldName[], values: Partial<FieldValues>): string | null {
  const clauses = (
    [
      ["packQuantity", "pack quantity"],
      ["loadRating", "load rating"],
      ["unitPrice", "unit price"],
    ] as const
  )
    .filter(([field]) => fields.includes(field))
    .map(([field, label]) => `(?:the )?${label} is ${escape(written(field, values))}`)
    .join("|");
  const whole = new RegExp(`^(?:${clauses})(?:(?:, and |, | and )(?:${clauses}))*\\.?$`, "i");
  return whole.test(text.trim()) ? null : "A load or price may only be stated in its fixed clause, on its own";
}

function sentenceProblem({ text, fields }: Sentence, values: Partial<FieldValues>): string | null {
  if (!fields.length) return "A sentence lists no field";
  const missing = fields.find((f) => values[f] === undefined);
  if (missing) return `A sentence uses ${missing}, which this product does not publish`;
  if (/[.!?]\s+\S/.test(text.trim())) return "Each entry must be one sentence";
  const meaning = meaningProblem(text, values);
  if (meaning) return meaning;

  if (fields.includes("loadRating") || fields.includes("unitPrice")) return figuresProblem(text, fields, values);

  // A size is accepted only as the exact stored phrase, so no number or unit can be moved.
  let rest = text;
  if (fields.includes("size")) rest = rest.replace(phrase(written("size", values)), " , ");
  const odd = /[^A-Za-z0-9 .,:;'()-]/.exec(rest);
  if (odd) return `"${odd[0]}" is not part of a listed value`;

  const factWords = new Set(fields.flatMap((f) => wordsOf(written(f, values)).map(singular)));
  // Units belong to the exact size phrase, never on their own.
  for (const unit of ["mm", "kg", "g", "x"]) factWords.delete(unit);
  const factNumbers = new Set(
    fields.filter((f) => f !== "size").flatMap((f) => written(f, values).match(/\d+/g) ?? []),
  );

  const loose = (rest.match(/\d+(?:\.\d+)?/g) ?? []).find((n) => !factNumbers.has(n));
  if (loose !== undefined) return `The number ${loose} is not a listed value written as stored`;

  for (const word of wordsOf(rest)) {
    if (PLAIN_WORDS.has(word) || factWords.has(singular(word))) continue;
    const number = NUMBER_WORDS[word];
    if (number !== undefined && fields.includes("packQuantity") && values.packQuantity === number) continue;
    return `"${word}" is not in the listed fields`;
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
