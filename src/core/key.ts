import { z } from "zod";
import { type AnswerKey, keySchema } from "./schema";

export type KeyResult = { ok: true; key: AnswerKey } | { ok: false; error: string };

export function parseKey(json: string): KeyResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: "Answer key is not valid JSON" };
  }
  const result = keySchema.safeParse(data);
  if (result.success) return { ok: true, key: result.data };
  return { ok: false, error: `Answer key is malformed:\n${z.prettifyError(result.error)}` };
}
