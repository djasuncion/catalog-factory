import { describe, expect, test } from "vitest";
import { parseKey } from "../../src/core/key";
import { FIELD_NAMES, readPageSchema } from "../../src/core/schema";

const entry = (expected: unknown, planted: string | null = null) => ({
  expected,
  page: "quillmarsh-1.png",
  planted,
});

function product(id = "t01", overrides: Record<string, unknown> = {}) {
  return {
    id,
    supplier: "quillmarsh",
    fields: {
      sku: entry("QM-0001-A"),
      name: entry("Test hinge"),
      category: entry("hinge"),
      material: entry("steel"),
      finish: entry("absent"),
      size: entry([76000, 51000]),
      packQuantity: entry(2),
      unitPrice: entry(425),
      loadRating: entry(20000),
      ...overrides,
    },
  };
}
const parse = (...products: unknown[]) => parseKey(JSON.stringify({ products }));

describe("answer key", () => {
  test("a valid key parses", () => {
    const r = parse(product());
    expect(r.ok && r.key.products[0]?.fields.size.expected).toEqual([76000, 51000]);
  });

  test("a planted problem is a hold", () => {
    expect(parse(product("t01", { unitPrice: entry("hold", "price") })).ok).toBe(true);
  });

  test.each([
    ["hold without a planted kind", { finish: entry("hold") }],
    ["the text hold as a name", { name: entry("hold") }],
    ["planted kind without hold", { unitPrice: entry(425, "price") }],
    ["absent with a planted kind", { finish: entry("absent", "required") }],
    ["unknown planted kind", { unitPrice: entry("hold", "mystery") }],
    ["fractional cents", { unitPrice: entry(4.25) }],
    ["zero price", { unitPrice: entry(0) }],
    ["money as text", { unitPrice: entry("$4.25") }],
    ["one dimension", { size: entry([76000]) }],
    ["unknown category", { category: entry("widget") }],
    ["extra field", { color: entry("red") }],
    ["page outside the folder", { sku: { expected: "A", page: "../x.png", planted: null } }],
    ["blank text", { name: entry("  ") }],
  ])("rejects %s", (_, overrides) => {
    expect(parse(product("t01", overrides)).ok).toBe(false);
  });

  test("the error names the field", () => {
    const r = parse(product("t01", { unitPrice: entry(0) }));
    expect(!r.ok && r.error).toContain("unitPrice");
  });

  test("a missing field is rejected", () => {
    const p = product();
    Reflect.deleteProperty(p.fields, "sku");
    const r = parse(p);
    expect(!r.ok && r.error).toContain("sku");
  });

  test("repeated ids are rejected", () => {
    const r = parse(product("t01"), product("t01"));
    expect(!r.ok && r.error).toContain("ids repeat");
  });

  test("invalid JSON gives a clear error", () => {
    expect(parseKey("{")).toEqual({ ok: false, error: "Answer key is not valid JSON" });
  });
});

describe("reader output", () => {
  const cell = { raw: "76 x 51 mm", quote: "76 x 51 mm", certainty: "clear" };
  const row = (cellFor: (f: string) => unknown) => ({
    fields: Object.fromEntries(FIELD_NAMES.map((f) => [f, cellFor(f)])),
    packPrice: null,
    secondSize: null,
  });
  const ok = (r: unknown) => readPageSchema.safeParse({ rows: [r], notes: [] }).success;

  test("a row with empty cells parses", () => {
    expect(ok(row((f) => (f === "size" ? cell : null)))).toBe(true);
  });

  test("a missing field is rejected", () => {
    const missing = row(() => null);
    Reflect.deleteProperty(missing.fields, "sku");
    expect(ok(missing)).toBe(false);
  });

  test("an unsure cell, pack price and second size parse", () => {
    const unsure = { ...cell, certainty: "unsure" };
    expect(ok({ ...row(() => unsure), packPrice: cell, secondSize: cell })).toBe(true);
  });

  test("an extra key is rejected", () => {
    expect(ok({ ...row(() => null), color: cell })).toBe(false);
  });

  test("anything the JSON schema allows the model to send in a note is accepted", () => {
    const note = { quote: " ", skus: [" "], field: null, raw: null };
    expect(readPageSchema.safeParse({ rows: [], notes: [note] }).success).toBe(true);
  });

  test("notes may state a pack price, but not an unknown field", () => {
    const note = { quote: "QM-0001-A is now $8.50 per pack", skus: ["QM-0001-A"], field: "packPrice", raw: "$8.50" };
    const notesOk = (n: unknown) => readPageSchema.safeParse({ rows: [], notes: [n] }).success;
    expect(notesOk(note)).toBe(true);
    expect(notesOk({ ...note, field: "color" })).toBe(false);
  });

  test("an unknown certainty is rejected", () => {
    expect(ok(row(() => ({ ...cell, certainty: "maybe" })))).toBe(false);
  });
});
