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

test("every publishable product has a current saved description that passes the rule", () => {
  expect(shop.length).toBeGreaterThan(20);
  for (const product of shop) {
    const saved = savedDescription(run, product);
    expect(saved, product.id).toBeDefined();
    expect(descriptionProblem(saved!, product.values), product.id).toBeNull();
    expect(describeProduct(product.values, saved).source).toBe("ai");
  }
});

test("a description is dropped once a fact it was written from changes", () => {
  const product = structuredClone(shop[0]!);
  expect(savedDescription(run, product)).toBeDefined();
  product.values.material = "brass";
  expect(savedDescription(run, product)).toBeUndefined();
});
