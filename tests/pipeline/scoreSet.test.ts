import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { FIELD_NAMES } from "../../src/core/schema";
import { REQUIRED_FROZEN, claimAttempt, hashSource } from "../../src/pipeline/holdoutGate";
import { readPromptHash, sha256 } from "../../src/pipeline/run";
import { report, scoreSet } from "../../src/pipeline/scoreSet";
import { readRow } from "../core/fixtures";

// A made-up one-product set in a temp folder. The real holdout is never touched.
let root = "";
const put = (file: string, data: unknown) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), typeof data === "string" ? data : JSON.stringify(data));
};
const PAGE = "quillmarsh-9.png";
const SECRET = "Secret hinge name";
const KEY_SECRET = "Key only secret";
// 20 products of 9 fields with 20 planted names, the shape the spec requires of a holdout.
const keyOf = (count: number) => ({
  products: Array.from({ length: count }, (_, i) => ({
    id: `k${i}`,
    supplier: "quillmarsh",
    fields: Object.fromEntries(
      FIELD_NAMES.map((f) => [
        f,
        f === "name"
          ? { expected: "hold", page: PAGE, planted: "duplicate" }
          : { expected: f === "material" || f === "finish" ? KEY_SECRET : "absent", page: PAGE, planted: null },
      ]),
    ),
  })),
});
const key = keyOf(20);
const run = (set: string, changes: Record<string, unknown> = {}) => ({
  set,
  model: "m",
  promptHash: readPromptHash(),
  pipelineCommit: "c",
  date: "2026-01-01",
  pages: [{ file: PAGE, inputHash: sha256("png"), result: { rows: [readRow({ name: SECRET })], notes: [] } }],
  ...changes,
});
function make(set: "dev" | "holdout", changes: Record<string, unknown> = {}) {
  const base = set === "dev" ? "data/dev" : "eval/holdout";
  put(`${base}/pages/${PAGE}`, "png");
  put(`${base}/key.json`, key);
  put(`data/runs/${set}/read.json`, run(set, changes));
}
const freezeOf = (files: string[], note = "a") => ({
  readPromptHash: readPromptHash(),
  files: Object.fromEntries(files.map((f) => [f, hashSource(note)])),
});
const freeze = (note = "a") => {
  for (const file of REQUIRED_FROZEN) put(file, note);
  const data = freezeOf(REQUIRED_FROZEN, note);
  put("data/freeze.json", data);
  return hashSource(JSON.stringify(data));
};
// A holdout run as the read command leaves it: frozen, attempted, then saved.
function makeHoldout() {
  const freezeHash = freeze();
  claimAttempt(root, { date: "d" });
  make("holdout", { freezeHash });
}

beforeEach(() => (root = mkdtempSync(join(tmpdir(), "cf-score-"))));
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("score command states", () => {
  test("a missing holdout run is not run, and a missing dev run is broken", () => {
    expect(report(scoreSet(root, "dev"))).toBe("dev: BROKEN. The saved dev run is missing");
    expect(report(scoreSet(root, "holdout"))).toBe("holdout: not run");
  });

  test("before the run, a usable holdout key stays silent and a bad one is reported without its contents", () => {
    put(`eval/holdout/pages/${PAGE}`, "png");
    put("eval/holdout/key.json", key);
    expect(report(scoreSet(root, "holdout"))).toBe("holdout: not run");
    put("eval/holdout/key.json", { products: [{ id: KEY_SECRET }] });
    expect(report(scoreSet(root, "holdout"))).toBe("holdout: BROKEN. The answer key is malformed");
    put("eval/holdout/key.json", keyOf(5));
    expect(report(scoreSet(root, "holdout"))).toContain("does not have the entries");
    put("eval/holdout/key.json", key);
    rmSync(join(root, `eval/holdout/pages/${PAGE}`));
    expect(report(scoreSet(root, "holdout"))).toContain("names a page that does not exist");
  });

  test("an attempt with no run is broken", () => {
    claimAttempt(root, { date: "d" });
    expect(scoreSet(root, "holdout").status).toBe("broken");
  });

  test("a good run is scored, and missed marks are reported", () => {
    make("dev");
    const result = scoreSet(root, "dev");
    expect(result.status === "scored" && result.passed).toBe(false);
    expect(report(result)).toContain("MISS");
  });

  test.each([
    ["another prompt", { promptHash: "old" }],
    ["another set", { set: "holdout" }],
    ["a changed page", { pages: [{ file: PAGE, inputHash: "x", result: { rows: [], notes: [] } }] }],
    ["a missing page", { pages: [] }],
    ["an invalid shape", { extra: 1 }],
  ])("a run with %s is broken", (_, changes) => {
    make("dev", changes);
    expect(scoreSet(root, "dev").status).toBe("broken");
  });

  test("a holdout run without a matching freeze is broken", () => {
    make("holdout");
    expect(scoreSet(root, "holdout").status).toBe("broken");
    makeHoldout();
    expect(scoreSet(root, "holdout").status).toBe("scored");
    put("src/core/limits.ts", "changed");
    expect(report(scoreSet(root, "holdout"))).toContain("frozen file changed");
  });

  test("changing the rules and the freeze together cannot rescore the same reads", () => {
    makeHoldout();
    freeze("tuned");
    expect(report(scoreSet(root, "holdout"))).toContain("not the one the pages were read under");
  });

  test("a freeze that leaves out a rule file is refused", () => {
    makeHoldout();
    put("data/freeze.json", freezeOf(REQUIRED_FROZEN.filter((f) => f !== "src/core/limits.ts")));
    expect(report(scoreSet(root, "holdout"))).toContain("does not list src/core/limits.ts");
  });

  test("a holdout run with no recorded attempt is broken", () => {
    make("holdout", { freezeHash: freeze() });
    expect(report(scoreSet(root, "holdout"))).toContain("No holdout attempt");
  });

  test("a trimmed holdout key cannot be scored", () => {
    makeHoldout();
    put("eval/holdout/key.json", keyOf(5));
    expect(report(scoreSet(root, "holdout"))).toContain("does not have the entries");
  });

  test("holdout output shows counts and no values from the run or the key", () => {
    makeHoldout();
    const text = report(scoreSet(root, "holdout"));
    expect(text).toContain("right");
    for (const value of [SECRET, KEY_SECRET, "QM-0001-A", "$4.25"]) expect(text).not.toContain(value);
  });

  test("a malformed holdout key is not echoed", () => {
    makeHoldout();
    put("eval/holdout/key.json", { products: [{ id: SECRET }] });
    expect(report(scoreSet(root, "holdout"))).toBe("holdout: BROKEN. The answer key is malformed");
  });
});
