import { z } from "zod";
import type { Decision } from "../core/pipeline";
import { FIELD_NAMES } from "../core/schema";

const KEY = "catalog-factory.decisions.v1";

const decisionsSchema = z.array(
  z.strictObject({
    productId: z.string(),
    field: z.enum(FIELD_NAMES),
    action: z.enum(["accept", "edit", "reject"]),
    value: z.string().max(200).optional(),
    confirmed: z.boolean().optional(),
  }),
);

// Storage can be blocked, empty or stale. The shop then starts from the recorded decisions.
export function loadDecisions(storage: () => Storage = () => localStorage): Decision[] {
  try {
    return decisionsSchema.parse(JSON.parse(storage().getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function saveDecisions(decisions: Decision[], storage: () => Storage = () => localStorage): void {
  try {
    if (decisions.length) storage().setItem(KEY, JSON.stringify(decisions));
    else storage().removeItem(KEY);
  } catch {
    // The decisions still apply until the page is closed.
  }
}
