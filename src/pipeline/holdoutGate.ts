import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { readPromptHash, sha256 } from "./run";

export const FREEZE_FILE = "data/freeze.json";
export const ATTEMPT_FILE = "data/runs/holdout/attempt.json";

// The marker must be committed, never deleted or stashed: a copy of the repo without it could read again.
const ALREADY_ATTEMPTED =
  "A holdout attempt is already recorded. Commit the attempt file as it is. Only a crash before any output allows a rerun, and it must be logged";

// Everything that decides what is read, published or counted.
export const REQUIRED_FROZEN = [
  "scripts/read.ts",
  "scripts/score.ts",
  "src/core/checks.ts",
  "src/core/cross.ts",
  "src/core/key.ts",
  "src/core/limits.ts",
  "src/core/normalize.ts",
  "src/core/pipeline.ts",
  "src/core/schema.ts",
  "src/core/scoring.ts",
  "src/pipeline/claude.ts",
  "src/pipeline/holdoutGate.ts",
  "src/pipeline/readPrompt.ts",
  "src/pipeline/run.ts",
  "src/pipeline/savedScores.ts",
  "src/pipeline/scoreSet.ts",
];

export const freezeSchema = z.strictObject({
  readPromptHash: z.string(),
  files: z.record(z.string(), z.string()).refine((f) => Object.keys(f).length > 0, { error: "no frozen files" }),
});

export function freezeProblem(root: string): string | null {
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: "pipe" });
  try {
    git("ls-files", "--error-unmatch", FREEZE_FILE);
  } catch {
    return "The holdout runs only after the freeze file is committed";
  }
  if (existsSync(join(root, ATTEMPT_FILE))) return ALREADY_ATTEMPTED;
  if (git("status", "--porcelain", "--untracked-files=normal").trim()) return "The working tree has uncommitted changes";
  return frozenProblem(root);
}

// The hash comparison alone, which the score command repeats on every run.
export function frozenProblem(root: string): string | null {
  let freeze;
  try {
    freeze = freezeSchema.parse(JSON.parse(readFileSync(join(root, FREEZE_FILE), "utf8")));
  } catch {
    return "The freeze file is malformed";
  }
  if (freeze.readPromptHash !== readPromptHash()) return "The reader prompt, model or schema changed after the freeze";
  const unlisted = REQUIRED_FROZEN.find((file) => !(file in freeze.files));
  if (unlisted) return `The freeze file does not list ${unlisted}`;
  for (const [file, hash] of Object.entries(freeze.files)) {
    let actual: string;
    try {
      actual = hashSource(readFileSync(join(root, file), "utf8"));
    } catch {
      return `A frozen file is missing: ${file}`;
    }
    if (actual !== hash) return `A frozen file changed: ${file}`;
  }
  return null;
}

export const freezeFileHash = (root: string) => hashSource(readFileSync(join(root, FREEZE_FILE), "utf8"));

// Line endings differ between Windows and CI checkouts.
export const hashSource = (text: string) => sha256(text.replace(/\r\n/g, "\n"));

// Created exclusively before the first call, so a failed or second attempt cannot read again.
export function claimAttempt(root: string, details: Record<string, string>): string | null {
  const file = join(root, ATTEMPT_FILE);
  mkdirSync(dirname(file), { recursive: true });
  try {
    writeFileSync(file, `${JSON.stringify(details, null, 2)}\n`, { flag: "wx" });
    return null;
  } catch {
    return ALREADY_ATTEMPTED;
  }
}
