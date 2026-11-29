import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseKey } from "../core/key";
import { type AnswerKey, FIELD_NAMES } from "../core/schema";
import { buildCatalog } from "../core/pipeline";
import { type Mark, type Score, type Tally, passMarks, scoreCatalog } from "../core/scoring";
import { ATTEMPT_FILE, freezeFileHash, frozenProblem } from "./holdoutGate";
import { type ReadRun, readPromptHash, readRunSchema, sha256 } from "./run";

export type SetName = "dev" | "holdout";
export type SetResult =
  | { set: SetName; status: "not run" }
  | { set: SetName; status: "broken"; error: string }
  | { set: SetName; status: "scored"; score: Score; marks: Mark[]; passed: boolean; run: ReadRun };

// This is the only code that opens a holdout answer key.
const PATHS = {
  dev: { pages: "data/dev/pages", key: "data/dev/key.json", run: "data/runs/dev/read.json" },
  holdout: { pages: "eval/holdout/pages", key: "eval/holdout/key.json", run: "data/runs/holdout/read.json" },
};

function loadRun(root: string, set: SetName): { run: ReadRun } | { error: string } {
  const paths = PATHS[set];
  let run: ReadRun;
  try {
    run = readRunSchema.parse(JSON.parse(readFileSync(join(root, paths.run), "utf8")));
  } catch {
    return { error: "The saved run is not valid" };
  }
  if (run.set !== set) return { error: "The saved run belongs to another set" };
  if (run.promptHash !== readPromptHash()) return { error: "The saved run was made with another prompt, model or schema" };
  const files = readdirSync(join(root, paths.pages)).filter((f) => f.endsWith(".png")).sort();
  if (files.join() !== run.pages.map((p) => p.file).sort().join()) {
    return { error: "The saved run does not cover exactly the pages of this set" };
  }
  for (const page of run.pages) {
    if (sha256(readFileSync(join(root, paths.pages, page.file))) !== page.inputHash) {
      return { error: `A page changed after the run: ${page.file}` };
    }
  }
  return { run };
}

// The size the spec gives the holdout, so a trimmed key cannot pass.
function holdoutShapeProblem(key: AnswerKey): string | null {
  const entries = key.products.flatMap((p) => FIELD_NAMES.map((f) => p.fields[f]));
  const planted = entries.filter((e) => e.planted !== null).length;
  const ok = entries.length === 180 && planted >= 20 && entries.length - planted >= 140;
  return ok ? null : "The answer key does not have the entries the spec requires";
}

// Run before the holdout is read, while the key format can still be fixed. It reports only whether
// the key is usable, never anything in it.
function keyReadinessProblem(root: string): string | null {
  const paths = PATHS.holdout;
  if (!existsSync(join(root, paths.key))) return null;
  const key = parseKey(readFileSync(join(root, paths.key), "utf8"));
  if (!key.ok) return "The answer key is malformed";
  const files = new Set(readdirSync(join(root, paths.pages)));
  const known = key.key.products.every((p) => FIELD_NAMES.every((f) => files.has(p.fields[f].page)));
  return known ? holdoutShapeProblem(key.key) : "The answer key names a page that does not exist";
}

export function scoreSet(root: string, set: SetName): SetResult {
  if (!existsSync(join(root, PATHS[set].run))) {
    if (set === "holdout" && existsSync(join(root, ATTEMPT_FILE))) {
      return { set, status: "broken", error: "A holdout attempt is recorded but no run was saved" };
    }
    // Reading exists, so the dev run is required from here on.
    if (set === "dev") return { set, status: "broken", error: "The saved dev run is missing" };
    const problem = keyReadinessProblem(root);
    if (problem) return { set, status: "broken", error: problem };
    return { set, status: "not run" };
  }
  if (set === "holdout") {
    const problem = frozenProblem(root);
    if (problem) return { set, status: "broken", error: problem };
    if (!existsSync(join(root, ATTEMPT_FILE))) return { set, status: "broken", error: "No holdout attempt is recorded" };
  }
  const loaded = loadRun(root, set);
  if ("error" in loaded) return { set, status: "broken", error: loaded.error };
  if (set === "holdout" && loaded.run.freezeHash !== freezeFileHash(root)) {
    return { set, status: "broken", error: "The freeze file is not the one the pages were read under" };
  }
  const key = parseKey(readFileSync(join(root, PATHS[set].key), "utf8"));
  // A holdout parse error is not echoed, so no part of the key reaches the terminal.
  if (!key.ok) return { set, status: "broken", error: set === "dev" ? key.error : "The answer key is malformed" };
  const shape = set === "holdout" ? holdoutShapeProblem(key.key) : null;
  if (shape) return { set, status: "broken", error: shape };
  const score = scoreCatalog(key.key, buildCatalog(loaded.run.pages));
  const marks = passMarks(score);
  return { set, status: "scored", score, marks, passed: marks.every((m) => m.pass), run: loaded.run };
}

const percent = (n: number, of: number) => (of ? `${((100 * n) / of).toFixed(1)}%` : "n/a");
const line = (name: string, t: Tally) =>
  `  ${name.padEnd(14)} right ${String(t.right).padStart(3)}  wrong ${String(t.wrong).padStart(3)}  blank ${String(t.blank).padStart(3)}  of ${t.total}`;

export function report(result: SetResult): string {
  if (result.status === "not run") return `${result.set}: not run`;
  if (result.status === "broken") return `${result.set}: BROKEN. ${result.error}`;
  const { score, marks, run, set, passed } = result;
  return [
    `${set}: ${passed ? "all marks met" : "marks missed"} (run ${run.date}, ${run.model})`,
    ...marks.map((m) => {
      const value = m.of === null ? String(m.count) : `${m.count}/${m.of} (${percent(m.count, m.of)})`;
      return `  ${m.pass ? "pass" : "MISS"}  ${m.label.padEnd(26)} ${value}, mark ${m.limit}`;
    }),
    line("all fields", score.all),
    ...(score.extraRows
      ? [`  rows not in the key: ${score.extraRows}, with ${score.invented} published fields counted as wrong`]
      : []),
    ...Object.entries(score.bySupplier).map(([name, t]) => line(name, t)),
    ...Object.entries(score.byField).map(([name, t]) => line(name, t)),
  ].join("\n");
}
