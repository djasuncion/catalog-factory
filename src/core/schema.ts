import { z } from "zod";

export const FIELD_NAMES = [
  "sku",
  "name",
  "category",
  "material",
  "finish",
  "size",
  "packQuantity",
  "unitPrice",
  "loadRating",
] as const;
export type FieldName = (typeof FIELD_NAMES)[number];

export const REQUIRED_FIELDS: readonly FieldName[] = [
  "sku",
  "name",
  "category",
  "material",
  "size",
  "packQuantity",
  "unitPrice",
];

export const CATEGORIES = ["hinge", "hook", "handle", "bracket"] as const;
export const PLANTED_KINDS = ["required", "price", "unit", "range", "duplicate", "conflict"] as const;

const text = z.string().trim().min(1);
const positiveInt = z.int().positive();

// Money in cents, lengths in micrometers, load in grams.
export const fieldValueSchemas = {
  sku: text,
  name: text,
  category: z.enum(CATEGORIES),
  material: text,
  finish: text,
  size: z.tuple([positiveInt, positiveInt]),
  packQuantity: positiveInt,
  unitPrice: positiveInt,
  loadRating: positiveInt,
} as const satisfies Record<FieldName, z.ZodType>;

export type FieldValues = { [F in FieldName]: z.infer<(typeof fieldValueSchemas)[F]> };
export type FieldValue = FieldValues[FieldName];

const pageFile = z.string().regex(/^[a-z0-9-]+\.png$/);

function keyEntry<T extends z.ZodType>(value: T) {
  return z
    .strictObject({
      expected: z.union([z.literal("absent"), z.literal("hold"), value]),
      page: pageFile,
      planted: z.enum(PLANTED_KINDS).nullable(),
    })
    .refine((e: { expected?: unknown; planted: string | null }) => (e.expected === "hold") === (e.planted !== null), {
      error: 'expected is "hold" exactly when a problem is planted',
    });
}

const keyFields = z.strictObject({
  sku: keyEntry(fieldValueSchemas.sku),
  name: keyEntry(fieldValueSchemas.name),
  category: keyEntry(fieldValueSchemas.category),
  material: keyEntry(fieldValueSchemas.material),
  finish: keyEntry(fieldValueSchemas.finish),
  size: keyEntry(fieldValueSchemas.size),
  packQuantity: keyEntry(fieldValueSchemas.packQuantity),
  unitPrice: keyEntry(fieldValueSchemas.unitPrice),
  loadRating: keyEntry(fieldValueSchemas.loadRating),
});

export const keySchema = z.strictObject({
  products: z
    .array(z.strictObject({ id: text, supplier: text, fields: keyFields }))
    .refine((ps) => new Set(ps.map((p) => p.id)).size === ps.length, { error: "product ids repeat" }),
});
export type AnswerKey = z.infer<typeof keySchema>;

// One printed cell: the text as printed, and the line it came from.
export const readCellSchema = z.strictObject({
  raw: z.string(),
  quote: z.string(),
  certainty: z.enum(["clear", "unsure"]),
});
const cell = readCellSchema.nullable();

export const readRowSchema = z.strictObject({
  fields: z.strictObject({
    sku: cell,
    name: cell,
    category: cell,
    material: cell,
    finish: cell,
    size: cell,
    packQuantity: cell,
    unitPrice: cell,
    loadRating: cell,
  }),
  packPrice: cell,
  secondSize: cell,
});

// A printed remark. skus lists the products it names; field and raw are set when it states a value.
export const readNoteSchema = z.strictObject({
  quote: z.string().min(1),
  skus: z.array(z.string().min(1)),
  field: z.enum([...FIELD_NAMES, "packPrice"]).nullable(),
  raw: z.string().nullable(),
});

export const readPageSchema = z.strictObject({
  rows: z.array(readRowSchema),
  notes: z.array(readNoteSchema),
});
export type ReadPage = z.infer<typeof readPageSchema>;
