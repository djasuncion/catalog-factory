import type { Mark, Score } from "../core/scoring";
import type { SetName, SetResult } from "./scoreSet";

// What the site may show: marks and counts, never a value from a run or a key.
export type SavedSet =
  | { set: SetName; status: "not run" }
  | { set: SetName; status: "scored"; date: string; model: string; passed: boolean; marks: Mark[]; score: Score };
export type SavedScores = { sets: SavedSet[] };

export function toSaved(results: SetResult[]): SavedScores {
  return {
    sets: results.flatMap((r): SavedSet[] => {
      if (r.status === "broken") return [];
      if (r.status === "not run") return [{ set: r.set, status: r.status }];
      const { set, status, run, passed, marks, score } = r;
      return [{ set, status, date: run.date, model: run.model, passed, marks, score }];
    }),
  };
}
