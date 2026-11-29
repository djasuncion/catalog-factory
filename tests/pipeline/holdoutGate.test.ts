import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { claimAttempt, freezeProblem, hashSource } from "../../src/pipeline/holdoutGate";
import { readPromptHash } from "../../src/pipeline/run";

let root = "";
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
const put = (file: string, text: string) => writeFileSync(join(root, file), text);
const commit = () => {
  git("add", "-A");
  git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "c");
};
const freeze = (changes: Record<string, unknown> = {}) =>
  put("data/freeze.json", JSON.stringify({ readPromptHash: readPromptHash(), files: { "rules.ts": hashSource("a\n") }, ...changes }));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "cf-gate-"));
  git("init", "-q");
  mkdirSync(join(root, "data"));
  put("rules.ts", "a\n");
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
    ["a changed frozen file", { files: { "rules.ts": hashSource("b\n") } }, "frozen file changed"],
    ["a missing frozen file", { files: { "gone.ts": hashSource("a\n") } }, "missing"],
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

  test("line endings do not change a hash", () => {
    expect(hashSource("a\r\nb\r\n")).toBe(hashSource("a\nb\n"));
  });
});

describe("single attempt", () => {
  test("only the first claim succeeds", () => {
    expect(claimAttempt(root, { date: "d" })).toBeNull();
    expect(claimAttempt(root, { date: "d" })).toContain("already recorded");
  });
});
