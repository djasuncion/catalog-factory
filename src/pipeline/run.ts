import { createHash } from "node:crypto";
import { z } from "zod";
import { type ReadPage, readPageSchema } from "../core/schema";
import { READ_MODEL, READ_SYSTEM_PROMPT, READ_USER_TEXT } from "./readPrompt";

export const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");

export function readJsonSchema(): string {
  const schema: Record<string, unknown> = z.toJSONSchema(readPageSchema);
  delete schema.$schema;
  return JSON.stringify(schema);
}

export const readPromptHash = () =>
  sha256([READ_MODEL, READ_SYSTEM_PROMPT, READ_USER_TEXT, readJsonSchema()].join("\n"));

export const readRunSchema = z.strictObject({
  set: z.enum(["dev", "holdout"]),
  model: z.string(),
  promptHash: z.string(),
  pipelineCommit: z.string(),
  // Holdout only: the freeze file as it was when the pages were read.
  freezeHash: z.string().optional(),
  date: z.string(),
  pages: z.array(z.strictObject({ file: z.string(), inputHash: z.string(), result: readPageSchema })),
});
export type ReadRun = z.infer<typeof readRunSchema>;

export type ReadPageRun = { file: string; inputHash: string; result: ReadPage };
