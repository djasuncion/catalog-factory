import { z } from "zod";
import type { Description } from "../core/claims";
import { formatValue } from "../core/format";
import type { PublishedProduct } from "../core/pipeline";
import { FIELD_NAMES } from "../core/schema";
import { DESCRIBE_MODEL, DESCRIBE_SYSTEM_PROMPT } from "./describePrompt";
import { sha256 } from "./run";

const sentence = z.strictObject({ text: z.string().min(1), fields: z.array(z.enum(FIELD_NAMES)) });
export const describeOutputSchema = z.strictObject({
  products: z.array(z.strictObject({ id: z.string(), sentences: z.array(sentence) })),
});

export const describeRunSchema = z.strictObject({
  set: z.enum(["dev", "holdout"]),
  model: z.string(),
  promptHash: z.string(),
  pipelineCommit: z.string(),
  date: z.string(),
  products: z.array(z.strictObject({ id: z.string(), inputHash: z.string(), sentences: z.array(sentence) })),
});
export type DescribeRun = z.infer<typeof describeRunSchema>;

export function describeJsonSchema(): string {
  const schema: Record<string, unknown> = z.toJSONSchema(describeOutputSchema);
  delete schema.$schema;
  return JSON.stringify(schema);
}

export const describePromptHash = () =>
  sha256([DESCRIBE_MODEL, DESCRIBE_SYSTEM_PROMPT, describeJsonSchema()].join("\n"));

// Only accepted values are ever sent. The supplier SKU and price are not needed to describe a product.
export function factsOf(product: PublishedProduct): Record<string, string> {
  return Object.fromEntries(
    FIELD_NAMES.filter((f) => f !== "sku" && f !== "unitPrice" && product.values[f] !== undefined).map((f) => [
      f,
      formatValue(f, product.values[f]!),
    ]),
  );
}

export const factsHash = (product: PublishedProduct) => sha256(JSON.stringify(factsOf(product)));

// A saved description counts only while the facts it was written from are unchanged.
export function savedDescription(run: DescribeRun | undefined, product: PublishedProduct): Description | undefined {
  const found = run?.products.find((p) => p.id === product.id);
  return found && found.inputHash === factsHash(product) ? found.sentences : undefined;
}
