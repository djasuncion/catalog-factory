import { formatValue } from "./format";
import type { FieldName, FieldValues } from "./schema";

export type Sentence = { text: string; fields: FieldName[] };
export type Description = Sentence[];

// A description may only take one of the shapes below, built from the values it lists. Free text was
// tried first: each review found another way to state something no value supports.

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const FIGURES = [
  ["packQuantity", "pack quantity"],
  ["loadRating", "load rating"],
  ["unitPrice", "unit price"],
] as const;

function shapes(fields: FieldName[], values: Partial<FieldValues>): string[] {
  // The escaped text of a value, only when the sentence lists that field.
  const own = (field: FieldName) =>
    fields.includes(field) && values[field] !== undefined ? escape(formatValue(field, values[field]!)) : null;
  const [name, category, material, finish, size] = (["name", "category", "material", "finish", "size"] as const).map(own);
  const found: string[] = [];

  if (name && material && size) {
    const kind = category ? `(?: ${category})?` : "";
    const surface = finish ? `(?: with an? ${finish} finish)?` : "";
    found.push(`${name}${kind} in ${material}${surface}, size ${size}\\.`);
    // The shape of the plain template.
    found.push(`${name}: ${material}${finish ? `(?:, ${finish} finish)?` : ""}, ${size}\\.`);
  }

  const clauses = FIGURES.flatMap(([field, label]) => (own(field) ? [`(?:the )?${label} is ${own(field)}`] : []));
  if (clauses.length) {
    const one = `(?:${clauses.join("|")})`;
    found.push(`${one}(?:(?:, and |, | and )${one})*\\.`);
  }
  const quantity = own("packQuantity");
  if (quantity) found.push(`pack quantity ${quantity}\\.`);
  return found;
}

function sentenceProblem({ text, fields }: Sentence, values: Partial<FieldValues>): string | null {
  if (!fields.length) return "A sentence lists no field";
  const missing = fields.find((f) => values[f] === undefined);
  if (missing) return `A sentence uses ${missing}, which this product does not publish`;
  const matches = shapes(fields, values).some((shape) => new RegExp(`^${shape}$`, "i").test(text));
  return matches ? null : "The sentence is not one of the allowed shapes built from its listed values";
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
    { text: `${values.name}: ${values.material}${finish}, ${formatValue("size", values.size!)}.`, fields: first },
    { text: `Pack quantity ${values.packQuantity}.`, fields: ["packQuantity"] },
  ];
}

export function describeProduct(values: Partial<FieldValues>, saved: Description | undefined) {
  return saved && descriptionProblem(saved, values) === null
    ? { sentences: saved, source: "ai" as const }
    : { sentences: templateDescription(values), source: "template" as const };
}
