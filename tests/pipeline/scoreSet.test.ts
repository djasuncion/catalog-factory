import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { FIELD_NAMES } from "../../src/core/schema";
import { claimAttempt, hashSource } from "../../src/pipeline/holdoutGate";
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
const key = {
  products: [
    {
      id: "k",
      supplier: "quillmarsh",
      fields: Object.fromEntries(
        FIELD_NAMES.map((f) => [f, { expected: "absent", page: PAGE, planted: null }]),
      ),
    },
  ],
};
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
const freeze = () => {
  put("rules.ts", "a");
  put("data/freeze.json", { readPromptHash: readPromptHash(), files: { "rules.ts": hashSource("a") } });
};

beforeEach(() => (root = mkdtempSync(join(tmpdir(), "cf-score-"))));
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("score command states", () => {
  test("no saved run is not run", () => {
    expect(report(scoreSet(root, "dev"))).toBe("dev: not run");
    expect(report(scoreSet(root, "holdout"))).toBe("holdout: not run");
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
    freeze();
    expect(scoreSet(root, "holdout").status).toBe("scored");
    put("rules.ts", "changed");
    expect(report(scoreSet(root, "holdout"))).toContain("frozen file changed");
  });

  test("holdout output shows counts and no values", () => {
    make("holdout");
    freeze();
    const text = report(scoreSet(root, "holdout"));
    expect(text).toContain("right");
    for (const value of [SECRET, "QM-0001-A", "$4.25"]) expect(text).not.toContain(value);
  });

  test("a malformed holdout key is not echoed", () => {
    make("holdout");
    freeze();
    put("eval/holdout/key.json", { products: [{ id: SECRET }] });
    expect(report(scoreSet(root, "holdout"))).toBe("holdout: BROKEN. The answer key is malformed");
  });
});
