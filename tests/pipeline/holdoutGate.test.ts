import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { REQUIRED_FROZEN, claimAttempt, freezeProblem, hashSource } from "../../src/pipeline/holdoutGate";
import { readPromptHash } from "../../src/pipeline/run";

let root = "";
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
const put = (file: string, text: string) => writeFileSync(join(root, file), text);
const commit = () => {
  git("add", "-A");
  git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "c");
};
const frozen = Object.fromEntries(REQUIRED_FROZEN.map((f) => [f, hashSource("a\n")]));
const freeze = (changes: Record<string, unknown> = {}) =>
  put("data/freeze.json", JSON.stringify({ readPromptHash: readPromptHash(), files: frozen, ...changes }));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "cf-gate-"));
  git("init", "-q");
  mkdirSync(join(root, "data"));
  for (const file of REQUIRED_FROZEN) {
    mkdirSync(join(root, file, ".."), { recursive: true });
    put(file, "a\n");
  }
  commit();
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("freeze gate", () => {
  test("opens for a committed freeze that matches", () => {
    freeze();
    commit();
    expect(freezeProblem(root)).toBeNull();
  });

  test("stays shut without a freeze file", () => {
    expect(freezeProblem(root)).toContain("committed");
  });

  test("stays shut for an untracked freeze file", () => {
    freeze();
    expect(freezeProblem(root)).toContain("committed");
  });

  test.each([
    ["an empty file list", { files: {} }, "malformed"],
    ["another prompt", { readPromptHash: "old" }, "changed after the freeze"],
    ["a changed frozen file", { files: { ...frozen, "src/core/limits.ts": hashSource("b\n") } }, "frozen file changed"],
    ["a missing frozen file", { files: { ...frozen, "gone.ts": hashSource("a\n") } }, "missing"],
    ["a list that leaves out a rule file", { files: { "scripts/read.ts": hashSource("a\n") } }, "does not list"],
  ])("stays shut for %s", (_, changes, message) => {
    freeze(changes);
    commit();
    expect(freezeProblem(root)).toContain(message);
  });

  test("stays shut with uncommitted changes", () => {
    freeze();
    commit();
    put("other.ts", "x");
    expect(freezeProblem(root)).toContain("uncommitted");
  });

  test("stays shut once an attempt is recorded, and says to commit it", () => {
    freeze();
    commit();
    claimAttempt(root, { date: "d" });
    expect(freezeProblem(root)).toContain("Commit the attempt file");
  });

  test("a freeze that is only staged does not open it", () => {
    freeze();
    git("add", "-A");
    expect(freezeProblem(root)).toContain("uncommitted");
  });

  test("line endings do not change a hash", () => {
    expect(hashSource("a\r\nb\r\n")).toBe(hashSource("a\nb\n"));
  });
});

test("every file in the rule folders is on the frozen list, unless it plays no part in the score", () => {
  // Descriptions are written after the score is taken.
  const unscored = ["src/core/claims.ts", "src/core/format.ts", "src/pipeline/describe.ts", "src/pipeline/describePrompt.ts"];
  const present = ["src/core", "src/pipeline"].flatMap((dir) => readdirSync(dir).map((f) => `${dir}/${f}`));
  expect(present.filter((f) => !REQUIRED_FROZEN.includes(f) && !unscored.includes(f))).toEqual([]);
});

describe("single attempt", () => {
  test("only the first claim succeeds", () => {
    expect(claimAttempt(root, { date: "d" })).toBeNull();
    expect(claimAttempt(root, { date: "d" })).toContain("already recorded");
  });
});
