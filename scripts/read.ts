import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { readPageSchema } from "../src/core/schema";
import { claimAttempt, freezeFileHash, freezeProblem } from "../src/pipeline/holdoutGate";
import { runClaude, userMessage } from "../src/pipeline/claude";
import { READ_MODEL, READ_SYSTEM_PROMPT, READ_USER_TEXT } from "../src/pipeline/readPrompt";
import { type ReadPageRun, type ReadRun, readJsonSchema, readPromptHash, sha256 } from "../src/pipeline/run";

// Only the page image folder is ever opened here, never an answer key.
const FOLDERS = { dev: "data/dev/pages", holdout: "eval/holdout/pages" } as const;

const [set, only] = process.argv.slice(2);
if (set !== "dev" && set !== "holdout") throw new Error("Usage: npm run read -- dev|holdout [page.png]");
const out = `data/runs/${set}`;
const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const today = new Date().toISOString().slice(0, 10);
if (set === "holdout") {
  if (only) throw new Error("The holdout is read once, all pages together");
  const problem = freezeProblem(".") ?? claimAttempt(".", { date: today, pipelineCommit: commit });
  if (problem) throw new Error(problem);
}
// Taken before any page is read.
const freezeHash = set === "holdout" ? freezeFileHash(".") : undefined;

const files = (await readdir(FOLDERS[set])).filter((f) => f.endsWith(".png") && (!only || f === only)).sort();
if (!files.length) throw new Error("No page images found");

const schema = readJsonSchema();
await mkdir(out, { recursive: true });
const pages: ReadPageRun[] = [];
for (const file of files) {
  const png = await readFile(`${FOLDERS[set]}/${file}`);
  // Written as each page finishes, to an ignored file, so no answer is lost if a later step fails.
  const keep = (stdout: string) => writeFileSync(`${out}/${file}.raw.local`, stdout);
  const run = await runClaude(READ_MODEL, READ_SYSTEM_PROMPT, schema, userMessage(READ_USER_TEXT, png), keep);
  if (!run.ok) throw new Error(`${file}: ${run.error}`);
  const parsed = readPageSchema.safeParse(run.output);
  if (!parsed.success) throw new Error(`${file}: output does not match the schema`);
  pages.push({ file, inputHash: sha256(png), result: parsed.data });
  console.log(`${file}: ${parsed.data.rows.length} rows, ${parsed.data.notes.length} notes`);
}

const result: ReadRun = {
  set,
  model: READ_MODEL,
  promptHash: readPromptHash(),
  pipelineCommit: commit,
  ...(freezeHash ? { freezeHash } : {}),
  date: today,
  pages,
};
// A single-page trial is kept apart so it can never pass for a full run.
const target = only ? `${out}/trial.local` : `${out}/read.json`;
await writeFile(target, `${JSON.stringify(result, null, 2)}\n`);
console.log(`saved ${target}`);
