import type { SavedScores, SavedSet } from "../pipeline/savedScores";

export const setTitle = (set: string) => (set === "holdout" ? "Holdout (unseen pages)" : "Development pages");

export function markValue(count: number, of: number | null): string {
  return of === null ? String(count) : `${count} of ${of}`;
}

// The headline is the unseen set when it exists. Until then it says what the dev figure is worth.
export function scoreLine(saved: unknown): string {
  const { sets } = saved as SavedScores;
  const scored = (name: string) => sets.find((s): s is SavedSet & { status: "scored" } => s.set === name && s.status === "scored");
  const best = scored("holdout") ?? scored("dev");
  if (!best) return "No score has been recorded yet.";
  const right = best.marks.find((m) => m.id === "right")!;
  const wrong = best.marks.find((m) => m.id === "wrong")!;
  const note = best.set === "holdout" ? "on unseen pages" : "on the pages used to build it; unseen pages are not scored yet";
  return `${markValue(right.count, right.of)} clean fields right and ${markValue(wrong.count, wrong.of)} fields wrong, ${note}.`;
}
