import { describe, expect, test } from "vitest";
import { type Description, describeProduct, descriptionProblem, templateDescription } from "../../src/core/claims";
import type { FieldName, FieldValues } from "../../src/core/schema";

const VALUES: Partial<FieldValues> = {
  sku: "QM-0001-A",
  name: "Butt hinge",
  category: "hinge",
  material: "stainless steel",
  finish: "brushed",
  size: [76000, 51000],
  packQuantity: 2,
  unitPrice: 425,
  loadRating: 20000,
};
const one = (text: string, ...fields: FieldName[]): Description => [{ text, fields }];
const problem = (text: string, ...fields: FieldName[]) => descriptionProblem(one(text, ...fields), VALUES);

describe("accepted descriptions", () => {
  test.each([
    ["A brushed stainless steel butt hinge.", ["name", "material", "finish"]],
    ["This hinge measures 76 x 51 mm.", ["category", "size"]],
    ["Sold as a pack of 2 at $4.25 each.", ["packQuantity", "unitPrice"]],
    ["Each pack holds two pieces.", ["packQuantity"]],
    ["The supplier rates it for 20 kg.", ["loadRating"]],
  ] as [string, FieldName[]][])("%s", (text, fields) => {
    expect(problem(text, ...fields)).toBeNull();
  });
});

describe("rejected descriptions", () => {
  test.each([
    ["a number not in the fields", "A hinge that is 80 mm long.", ["category", "size"]],
    ["a number from an unlisted field", "A hinge rated 20 kg.", ["category"]],
    ["a spelled number", "Comes in a pack of four.", ["packQuantity"]],
    ["pair for another quantity", "A hinge with a dozen screws.", ["category", "packQuantity"]],
    ["another unit", "Measures 76 x 51 inches.", ["size"]],
    ["a unit with no field for it", "Sized in mm.", ["material"]],
    ["another material", "A brass hinge.", ["category", "material"]],
    ["a material from an unlisted field", "A stainless hinge.", ["category"]],
    ["another finish", "A polished hinge.", ["category", "finish"]],
    ["another category", "A hinge that works as a hook.", ["category"]],
    ["a plural of another category", "Pairs well with our handles.", ["category"]],
    ["a quality claim", "The best hinge for the job.", ["category"]],
    ["a durability claim", "A rustproof hinge.", ["category"]],
    ["a hyphenated claim", "A long-lasting hinge.", ["category"]],
    ["a warranty claim", "A hinge with a lifetime guarantee.", ["category"]],
    ["an included extra", "A hinge supplied with screws.", ["category"]],
  ] as [string, string, FieldName[]][])("%s", (_, text, fields) => {
    expect(problem(text, ...fields)).not.toBeNull();
  });

  test("more than two sentences, or two sentences in one entry", () => {
    const s = one("A butt hinge.", "name")[0]!;
    expect(descriptionProblem([s, s, s], VALUES)).toContain("2 sentences");
    expect(problem("A butt hinge. A butt hinge.", "name")).toContain("one sentence");
  });

  test("nothing, no listed fields, or a field the product does not publish", () => {
    expect(descriptionProblem([], VALUES)).not.toBeNull();
    expect(problem("A hinge.")).toContain("lists no field");
    expect(descriptionProblem(one("A hinge.", "finish"), { category: "hinge" })).toContain("finish");
  });
});

describe("template and fallback", () => {
  test("the template passes its own rule, with and without optional fields", () => {
    for (const values of [VALUES, { ...VALUES, finish: undefined, loadRating: undefined }]) {
      expect(descriptionProblem(templateDescription(values), values)).toBeNull();
    }
  });

  test("a good saved description is used, a bad or missing one is replaced", () => {
    const good = one("A butt hinge.", "name");
    expect(describeProduct(VALUES, good)).toEqual({ sentences: good, source: "ai" });
    expect(describeProduct(VALUES, one("The best hinge.", "name")).source).toBe("template");
    expect(describeProduct(VALUES, undefined).source).toBe("template");
  });
});
