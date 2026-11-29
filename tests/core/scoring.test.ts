import { describe, expect, test } from "vitest";
import { buildCatalog } from "../../src/core/pipeline";
import { passMarks, scoreCatalog } from "../../src/core/scoring";
import type { AnswerKey, FieldName, PLANTED_KINDS } from "../../src/core/schema";
import { readRow } from "./fixtures";

const PAGE = "quillmarsh-9.png";
const VALUES = {
  sku: "QM-0001-A",
  name: "Test hinge",
  category: "hinge",
  material: "steel",
  finish: "zinc",
  size: [76000, 51000],
  packQuantity: 2,
  unitPrice: 425,
  loadRating: 20000,
};

type Change = { expected: unknown; planted?: (typeof PLANTED_KINDS)[number] };
function key(...products: Partial<Record<FieldName, Change>>[]): AnswerKey {
  return {
    products: products.map((changes, i) => ({
      id: `k${i}`,
      supplier: "quillmarsh",
      fields: Object.fromEntries(
        Object.entries(VALUES).map(([f, v]) => {
          const change = changes[f as FieldName];
          return [f, { expected: change ? change.expected : v, page: PAGE, planted: change?.planted ?? null }];
        }),
      ),
    })) as unknown as AnswerKey["products"],
  };
}
const catalog = (...rows: ReturnType<typeof readRow>[]) =>
  buildCatalog([{ file: PAGE, result: { rows, notes: [] } }]);

describe("outcomes, counted by hand", () => {
  test("a perfect row is 9 right", () => {
    const s = scoreCatalog(key({}), catalog(readRow()));
    expect(s.all).toEqual({ right: 9, wrong: 0, blank: 0, total: 9 });
    expect(s).toMatchObject({ clean: { right: 9, held: 0, total: 9 }, planted: { held: 0, total: 0 }, wrongPrices: 0 });
  });

  test("text compares without case or extra spaces", () => {
    const s = scoreCatalog(key({ name: { expected: "test  HINGE" } }), catalog(readRow()));
    expect(s.all.right).toBe(9);
  });

  test("a different published value is wrong, and a wrong price is counted apart", () => {
    const s = scoreCatalog(key({ unitPrice: { expected: 430 }, material: { expected: "brass" } }), catalog(readRow()));
    expect(s.all).toEqual({ right: 7, wrong: 2, blank: 0, total: 9 });
    expect(s.wrongPrices).toBe(1);
  });

  test("publishing a value where the key says absent is wrong", () => {
    const s = scoreCatalog(key({ finish: { expected: "absent" } }), catalog(readRow()));
    expect(s.all.wrong).toBe(1);
  });

  test("absent on both sides is right, absent against a value is blank", () => {
    const rows = catalog(readRow({ finish: null, loadRating: null }));
    const s = scoreCatalog(key({ finish: { expected: "absent" } }), rows);
    expect(s.all).toEqual({ right: 8, wrong: 0, blank: 1, total: 9 });
  });

  test("a held clean field is blank and counted as wrongly held", () => {
    const s = scoreCatalog(key({}), catalog(readRow({}, ["material"])));
    expect(s.all).toEqual({ right: 8, wrong: 0, blank: 1, total: 9 });
    expect(s.clean).toEqual({ right: 8, held: 1, total: 9 });
  });

  test("a held planted field is blank and counted as caught", () => {
    const planted = key({ unitPrice: { expected: "hold", planted: "price" } });
    const s = scoreCatalog(planted, catalog(readRow({ packPrice: "$9.00" })));
    expect(s.all).toEqual({ right: 8, wrong: 0, blank: 1, total: 9 });
    expect(s.planted).toEqual({ held: 1, total: 1 });
    expect(s.clean).toEqual({ right: 8, held: 0, total: 8 });
  });

  test("a published planted field is wrong and missed", () => {
    const s = scoreCatalog(key({ unitPrice: { expected: "hold", planted: "price" } }), catalog(readRow()));
    expect(s.all.wrong).toBe(1);
    expect(s.planted).toEqual({ held: 0, total: 1 });
    expect(s.wrongPrices).toBe(1);
  });

  test("a planted field left absent is blank but not caught", () => {
    const s = scoreCatalog(
      key({ loadRating: { expected: "hold", planted: "conflict" } }),
      catalog(readRow({ loadRating: null })),
    );
    expect(s.all.blank).toBe(1);
    expect(s.planted).toEqual({ held: 0, total: 1 });
  });
});

describe("matching rows to the key", () => {
  const second = { sku: "QM-0002-A", name: "Other hinge", size: "90 x 51 mm" };
  const secondKey = {
    sku: { expected: "QM-0002-A" },
    name: { expected: "Other hinge" },
    size: { expected: [90000, 51000] },
  };

  test("row order does not matter", () => {
    const s = scoreCatalog(key({}, secondKey), catalog(readRow(second), readRow()));
    expect(s.all.right).toBe(18);
  });

  test("a row the reader missed is all blank", () => {
    const s = scoreCatalog(key({}, secondKey), catalog(readRow()));
    expect(s.all).toEqual({ right: 9, wrong: 0, blank: 9, total: 18 });
  });

  test("an invented extra row counts every published field as wrong", () => {
    const s = scoreCatalog(key({}), catalog(readRow(), readRow(second)));
    expect(s.invented).toBe(9);
    expect(s.all).toEqual({ right: 9, wrong: 9, blank: 0, total: 9 });
    expect(s.wrongPrices).toBe(1);
  });

  test("a row from another page is not matched", () => {
    const other = buildCatalog([{ file: "quillmarsh-8.png", result: { rows: [readRow()], notes: [] } }]);
    expect(scoreCatalog(key({}), other).all.right).toBe(0);
  });

  test("a stray row sharing only generic values earns no credit for a missed product", () => {
    const planted = key({ unitPrice: { expected: "hold", planted: "price" } });
    const stray = readRow({
      sku: "ZZ-9",
      name: "Stray part",
      size: "200 x 40 mm",
      packQuantity: "7",
      unitPrice: "call",
      packPrice: null,
      loadRating: null,
    });
    const s = scoreCatalog(planted, catalog(stray));
    expect(s.planted.held).toBe(0);
    expect(s.extraRows).toBe(1);
  });

  test("a row with a wrong SKU and name still matches on the rest", () => {
    const s = scoreCatalog(key({}), catalog(readRow({ sku: "ZZ-9", name: "Misread" })));
    expect(s.all).toEqual({ right: 7, wrong: 2, blank: 0, total: 9 });
  });

  test("a held duplicate pair matches by its other values", () => {
    const dup = { sku: { expected: "hold", planted: "duplicate" }, name: { expected: "hold", planted: "duplicate" } } as const;
    const s = scoreCatalog(key(dup, dup), catalog(readRow({ name: "Twin hinge" }), readRow({ name: "Hinge twin" })));
    expect(s.planted).toEqual({ held: 4, total: 4 });
    expect(s.extraRows).toBe(0);
  });

  test("counts are grouped by field and supplier", () => {
    const s = scoreCatalog(key({ material: { expected: "brass" } }), catalog(readRow()));
    expect(s.byField.material).toEqual({ right: 0, wrong: 1, blank: 0, total: 1 });
    expect(s.bySupplier.quillmarsh).toEqual({ right: 8, wrong: 1, blank: 0, total: 9 });
  });
});

describe("pass marks", () => {
  const base = scoreCatalog(key({}), catalog(readRow()));
  const marks = (change: Partial<typeof base>) => passMarks({ ...base, ...change });
  const failed = (change: Partial<typeof base>) =>
    marks(change)
      .filter((m) => !m.pass)
      .map((m) => m.id);

  test("each mark passes exactly at its limit", () => {
    expect(
      failed({
        clean: { right: 90, held: 10, total: 100 },
        all: { right: 0, wrong: 2, blank: 0, total: 100 },
        planted: { held: 19, total: 20 },
        wrongPrices: 0,
      }),
    ).toEqual([]);
  });

  test("each mark fails just past its limit", () => {
    expect(
      failed({
        clean: { right: 89, held: 11, total: 100 },
        all: { right: 0, wrong: 3, blank: 0, total: 100 },
        planted: { held: 18, total: 20 },
        wrongPrices: 1,
      }),
    ).toEqual(["right", "wrong", "wrongPrices", "plantedHeld", "cleanHeld"]);
  });

  test("a mark with nothing to measure does not pass", () => {
    expect(failed({ planted: { held: 0, total: 0 } })).toContain("plantedHeld");
  });
});
