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
    ["Butt hinge in stainless steel with a brushed finish, size 76 x 51 mm.", ["name", "material", "finish", "size"]],
    ["Butt hinge hinge in stainless steel, size 76 x 51 mm.", ["name", "category", "material", "size"]],
    ["Butt hinge: stainless steel, brushed finish, 76 x 51 mm.", ["name", "material", "finish", "size"]],
    ["Pack quantity is 2.", ["packQuantity"]],
    ["Pack quantity is 2 and load rating is 20 kg.", ["packQuantity", "loadRating"]],
    ["The load rating is 20 kg.", ["loadRating"]],
    ["The unit price is $4.25.", ["unitPrice"]],
  ] as [string, FieldName[]][])("%s", (text, fields) => {
    expect(problem(text, ...fields)).toBeNull();
  });
});

describe("rejected descriptions", () => {
  test.each([
    ["a number not in the fields", "A hinge that is 80 mm long.", ["category", "size"]],
    ["a number from an unlisted field", "A hinge that holds 20.", ["category"]],
    ["a spelled number", "Comes in a pack of four.", ["packQuantity"]],
    ["pair for another quantity", "A hinge with a dozen screws.", ["category", "packQuantity"]],
    ["another unit", "Measures 76 x 51 inches.", ["size"]],
    ["a unit with no field for it", "Sized in mm.", ["material"]],
    ["another material", "A brass hinge.", ["category", "material"]],
    ["a material from an unlisted field", "A stainless hinge.", ["category"]],
    ["another finish", "A polished hinge.", ["category", "finish"]],
    ["another category", "A hinge that works as a hook.", ["category"]],
    ["a plural of another category", "Works with our handles.", ["category"]],
    ["inches written short", "Measures 76 x 51 in.", ["size"]],
    ["inches before a comma", "At 76 x 51 in, it fits.", ["size"]],
    ["yards", "Measures 76 x 51 yards.", ["size"]],
    ["plural tonnes", "Rated for 20 tonnes.", ["loadRating"]],
    ["ounces", "Rated for 20 oz.", ["loadRating"]],
    ["another currency", "It costs 4.25 euros.", ["unitPrice"]],
    ["cents for dollars", "It costs 4.25 cents.", ["unitPrice"]],
    ["a currency sign", "It costs €4.25.", ["unitPrice"]],
    ["a big spelled number", "Rated for fifty uses.", ["loadRating"]],
    ["half", "Half the size.", ["size"]],
    ["a fraction sign", "A ½ size hinge.", ["category"]],
    ["a plural material", "Fits plastics.", ["category"]],
    ["another colour", "A yellow hinge.", ["category"]],
    ["a size number used as a load", "Rated 76 kg at 20 kg.", ["size", "loadRating"]],
    ["a load number used as a pack", "Sold in a pack of 20.", ["packQuantity", "loadRating"]],
    ["a price number used as a size", "Size 4.25 x 51 mm.", ["size", "unitPrice"]],
    ["spelled dollars", "It costs 4.25 dollars.", ["unitPrice"]],
    ["a pack of another size, colon", "Pack quantity: 20.", ["packQuantity", "loadRating"]],
    ["a piece count from the load", "A 20-piece set.", ["packQuantity", "loadRating"]],
    ["a load without its unit", "Load rating: 76.", ["size", "loadRating"]],
    ["a weight claim", "Weighs 20 kg.", ["loadRating"]],
    ["an unlisted material", "Made of plywood.", ["material"]],
    ["a material grade", "Made of carbon steel.", ["material"]],
    ["hard wearing", "A hard-wearing hinge.", ["category"]],
    ["a negated claim", "It will not tarnish.", ["category"]],
    ["a standard", "ISO compliant hinge.", ["category"]],
    ["an origin", "A hinge made in Germany.", ["category"]],
    ["a use", "A hinge for bathrooms.", ["category"]],
    ["hyphen inches", "A 76-in hinge.", ["category", "size"]],
    ["inches in total", "A hinge 76 x 51 in total.", ["category", "size"]],
    ["another currency code", "Priced A$4.25.", ["unitPrice"]],
    ["a longer number", "Priced $4.255.", ["unitPrice"]],
    ["another script", "A hinge, прочный.", ["category"]],
    ["the unit price given as the pack price", "Priced at $4.25 per pack of 2.", ["packQuantity", "unitPrice"]],
    ["a pack priced", "The pack is priced at $4.25.", ["unitPrice"]],
    ["a load per pack", "Each pack is rated at 20 kg.", ["loadRating"]],
    ["a load per piece", "Each piece holds 20 kg.", ["loadRating"]],
    ["a load up to", "It holds up to 20 kg.", ["loadRating"]],
    ["the pack rated", "The pack is rated 20 kg.", ["loadRating"]],
    ["the item size as pack size", "The size of the pack is 76 x 51 mm.", ["size"]],
    ["the material as finish", "A hinge with a stainless steel finish.", ["category", "material"]],
    ["the finish as material", "A hinge made of brushed.", ["category", "finish"]],
    ["a price outside its clause", "Sold as a pack of 2 at $4.25 each.", ["packQuantity", "unitPrice"]],
    ["a load outside its clause", "The supplier rates it for 20 kg.", ["loadRating"]],
    ["a price per pack", "$4.25 each pack.", ["unitPrice"]],
    ["a pack unit price", "The pack unit price is $4.25.", ["unitPrice"]],
    ["a pack load rating", "The pack has a load rating of 20 kg.", ["loadRating"]],
    ["a load given to the item", "This hinge holds 20 kg.", ["category", "loadRating"]],
    ["a rating word with no load", "A maximum load rated hinge.", ["name"]],
    ["pack of two pairs", "Pack of two pairs.", ["packQuantity"]],
    ["a rating that reuses the pack number", "Load rating 2.", ["packQuantity"]],
    ["a price clause with a tail", "Unit price is $4.25, of a pack of 2.", ["unitPrice", "packQuantity"]],
    ["a load clause with a tail", "Load rating is 20 kg; that is for each pack.", ["loadRating"]],
    ["a price clause with a lead", "Each pack: unit price is $4.25.", ["unitPrice"]],
    ["a finish that is the material", "The finish is stainless steel.", ["material"]],
    ["a size that is a count", "The size is 2.", ["packQuantity", "size"]],
    ["twelve dozen", "Pack of 2 dozen.", ["packQuantity"]],
    ["a doubled space around a field", "The material  is brushed.", ["material", "finish"]],
    ["a comma around a field", "The material, is brushed.", ["material", "finish"]],
    ["a shape missing a listed value", "Butt hinge in brushed, size 76 x 51 mm.", ["name", "finish", "size"]],
    ["a shape with a tail", "Butt hinge in stainless steel, size 76 x 51 mm, rustproof.", ["name", "material", "size"]],
    ["a shape whose field is not listed", "Butt hinge in stainless steel, size 76 x 51 mm.", ["name", "size"]],
    ["a free sentence with only true words", "A brushed stainless steel butt hinge.", ["name", "material", "finish"]],
    ["rustless", "A rustless hinge.", ["category"]],
    ["bestselling", "A bestselling hinge.", ["category"]],
    ["a quality claim", "The best hinge for the job.", ["category"]],
    ["a durability claim", "A rustproof hinge.", ["category"]],
    ["a hyphenated claim", "A long-lasting hinge.", ["category"]],
    ["a warranty claim", "A hinge with a lifetime guarantee.", ["category"]],
    ["an included extra", "A hinge supplied with screws.", ["category"]],
  ] as [string, string, FieldName[]][])("%s", (_, text, fields) => {
    expect(problem(text, ...fields)).not.toBeNull();
  });

  test("more than two sentences, or two sentences in one entry", () => {
    const s = one("Pack quantity is 2.", "packQuantity")[0]!;
    expect(descriptionProblem([s, s, s], VALUES)).toContain("2 sentences");
    expect(problem("Pack quantity is 2. Pack quantity is 2.", "packQuantity")).toContain("allowed shapes");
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
    const good = one("Pack quantity is 2.", "packQuantity");
    expect(describeProduct(VALUES, good)).toEqual({ sentences: good, source: "ai" });
    expect(describeProduct(VALUES, one("The best hinge.", "name")).source).toBe("template");
    expect(describeProduct(VALUES, undefined).source).toBe("template");
  });
});
