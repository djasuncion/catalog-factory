import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { describeProduct } from "../src/core/claims";
import { buildCatalog, published } from "../src/core/pipeline";
import { runClaude, userMessage } from "../src/pipeline/claude";
import {
  type DescribeRun,
  describeJsonSchema,
  describeOutputSchema,
  describePromptHash,
  factsHash,
  factsOf,
} from "../src/pipeline/describe";
import { DESCRIBE_MODEL, DESCRIBE_SYSTEM_PROMPT } from "../src/pipeline/describePrompt";
import { readRunSchema } from "../src/pipeline/run";

const set = process.argv[2];
if (set !== "dev" && set !== "holdout") throw new Error("Usage: npm run describe -- dev|holdout");

const read = readRunSchema.parse(JSON.parse(readFileSync(`data/runs/${set}/read.json`, "utf8")));
const shop = published(buildCatalog(read.pages));
// One call for the whole set keeps usage low.
const request = JSON.stringify(shop.map((p) => ({ id: p.id, facts: factsOf(p) })));
const run = await runClaude(DESCRIBE_MODEL, DESCRIBE_SYSTEM_PROMPT, describeJsonSchema(), userMessage(request));
if (!run.ok) throw new Error(run.error);
const output = describeOutputSchema.parse(run.output);

const products = shop.flatMap((p) => {
  const written = output.products.find((o) => o.id === p.id);
  return written ? [{ id: p.id, inputHash: factsHash(p), sentences: written.sentences }] : [];
});
const result: DescribeRun = {
  set,
  model: DESCRIBE_MODEL,
  promptHash: describePromptHash(),
  pipelineCommit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  date: new Date().toISOString().slice(0, 10),
  products,
};
writeFileSync(`data/runs/${set}/describe.json`, `${JSON.stringify(result, null, 2)}\n`);

const kept = shop.filter((p) => describeProduct(p.values, products.find((d) => d.id === p.id)?.sentences).source === "ai");
console.log(`${shop.length} publishable products, ${kept.length} descriptions pass the rule, ${shop.length - kept.length} use the template`);
