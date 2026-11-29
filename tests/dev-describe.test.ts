import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { describeProduct, descriptionProblem } from "../src/core/claims";
import { buildCatalog, published } from "../src/core/pipeline";
import { describePromptHash, describeRunSchema, savedDescription } from "../src/pipeline/describe";
import { readRunSchema } from "../src/pipeline/run";

const load = (file: string) => JSON.parse(readFileSync(`data/runs/dev/${file}`, "utf8"));
const shop = published(buildCatalog(readRunSchema.parse(load("read.json")).pages));
const run = describeRunSchema.parse(load("describe.json"));

test("the saved descriptions were written with the current prompt", () => {
  expect(run.promptHash).toBe(describePromptHash());
});

test("every publishable product has a current description that passes the rule, or the template", () => {
  for (const product of shop) {
    const { sentences } = describeProduct(product.values, savedDescription(run, product));
    expect(descriptionProblem(sentences, product.values), product.id).toBeNull();
  }
});

test("a description is dropped once a fact it was written from changes", () => {
  const product = structuredClone(shop[0]!);
  expect(savedDescription(run, product)).toBeDefined();
  product.values.material = "brass";
  expect(savedDescription(run, product)).toBeUndefined();
});
