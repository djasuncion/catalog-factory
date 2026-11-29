import { type FieldResult, PARSERS, checkRow, hold, rangeProblem, secondSizeOf, sizesAgree } from "./checks";
import { type Note, type Product, checkConflicts, checkDuplicates, normalizeSku } from "./cross";
import { parseMoney, parseSize, squash } from "./normalize";
import { FIELD_NAMES, type FieldName, type FieldValue, type FieldValues, type ReadPage, REQUIRED_FIELDS } from "./schema";

export type Decision = {
  productId: string;
  field: FieldName;
  action: "accept" | "edit" | "reject";
  value?: string;
  // The person has seen that an edit disagrees with another printed value and keeps it.
  confirmed?: boolean;
};
export type PublishedProduct = Product & { values: Partial<FieldValues> };
export type DecisionResult = { ok: true; products: Product[] } | { ok: false; error: string; needsConfirm?: true };

// Page files are named "<supplier>-<number>.png".
const supplierOf = (file: string) => file.replace(/-[^-]*$/, "");

// Pass one set at a time, so joining sets can never change a result.
export function buildCatalog(pages: { file: string; result: ReadPage }[]): Product[] {
  const products: Product[] = [];
  const notes: Note[] = [];
  for (const { file, result } of pages) {
    const supplier = supplierOf(file);
    result.rows.forEach((row, i) => {
      const fields = checkRow(row, supplier, file);
      products.push({
        id: `${file.replace(/\.png$/, "")}-r${i + 1}`,
        supplier,
        fields,
        packPrice: row.packPrice?.raw ?? null,
        secondSize: secondSizeOf(row, fields.size),
      });
    });
    notes.push(...result.notes.map((n) => ({ ...n, supplier, page: file })));
  }
  checkDuplicates(products);
  checkConflicts(products, notes);
  return products;
}

export const isPublishable = (p: Product) => REQUIRED_FIELDS.every((f) => p.fields[f].status === "accepted");

export function published(products: Product[]): PublishedProduct[] {
  return products.filter(isPublishable).map((p) => ({
    ...p,
    values: Object.fromEntries(
      FIELD_NAMES.filter((f) => p.fields[f].status === "accepted").map((f) => [f, p.fields[f].value]),
    ) as Partial<FieldValues>,
  }));
}

const refuse = (error: string): DecisionResult => ({ ok: false, error });

function editedValue(
  products: Product[],
  product: Product,
  field: FieldName,
  raw: string,
): { ok: true; value: FieldValue } | { ok: false; error: string } {
  if (!squash(raw)) return { ok: false, error: "The new value is empty" };
  const parsed = PARSERS[field](raw);
  if (!parsed.ok) return { ok: false, error: parsed.reason };
  const category = product.fields.category;
  // A category still waiting for review is the best guide to the limits until it is decided.
  const known = category.status === "absent" ? null : (category.value as FieldValues["category"] | null);
  const range = rangeProblem(field, parsed.value, known);
  if (range) return { ok: false, error: range };
  if (field === "sku") {
    const sku = normalizeSku(parsed.value as string);
    const taken = products.some((p) => p.id !== product.id && normalizeSku(p.fields.sku.raw) === sku);
    if (taken) return { ok: false, error: "Another product already has this SKU" };
  }
  return { ok: true, value: parsed.value };
}

// Compares an edit with the other numbers the source printed for the same product.
function sourceDisagreement(product: Product, field: FieldName, value: FieldValue): string | null {
  if ((field === "unitPrice" || field === "packQuantity") && product.packPrice && squash(product.packPrice)) {
    const unit = field === "unitPrice" ? value : product.fields.unitPrice.value;
    const quantity = field === "packQuantity" ? value : product.fields.packQuantity.value;
    if (typeof unit !== "number" || typeof quantity !== "number") return null;
    const pack = parseMoney(product.packPrice);
    if (pack.ok && pack.value === unit * quantity) return null;
    return `The source prints a pack price of ${product.packPrice}, which does not match this`;
  }
  if (field === "size" && product.secondSize) {
    const second = parseSize(product.secondSize);
    if (second.ok && sizesAgree(value as number[], second.value)) return null;
    return `The source also prints ${product.secondSize}, which does not match this`;
  }
  return null;
}

function skuPublishedElsewhere(products: Product[], product: Product, value: FieldValue): boolean {
  const sku = normalizeSku(String(value));
  return products.some(
    (p) => p.id !== product.id && p.fields.sku.status === "accepted" && normalizeSku(String(p.fields.sku.value)) === sku,
  );
}

// Keeps the warnings on a field that is still waiting in step with the decided category.
function refreshRangeWarning(field: FieldResult, problem: string | null): void {
  const hadWarning = field.holds.some((h) => h.check === "range");
  field.holds = field.holds.filter((h) => h.check !== "range");
  if (problem) hold(field, "range", problem);
  else if (hadWarning && !field.holds.length) {
    hold(field, "range", "This was held under the earlier category. Confirm it for the new one");
  }
}

export function applyDecision(products: Product[], decision: Decision): DecisionResult {
  const next = structuredClone(products);
  const product = next.find((p) => p.id === decision.productId);
  if (!product) return refuse("No such product");
  const field: FieldResult = product.fields[decision.field];
  if (field.status !== "held") return refuse("This field is not held");
  if (decision.action === "reject") {
    field.status = "absent";
    field.value = null;
  } else if (decision.action === "accept") {
    if (field.value === null) return refuse("There is no value to accept. Edit it or reject it");
    if (decision.field === "sku" && skuPublishedElsewhere(next, product, field.value)) {
      return refuse("Another product already uses this SKU. Edit or reject this one");
    }
    const warnedUnder = product.fields.category.value;
    if (typeof warnedUnder === "string" && rangeProblem(decision.field, field.value, warnedUnder as FieldValues["category"])) {
      field.rangeAcceptedFor = warnedUnder;
    }
    field.status = "accepted";
  } else {
    const raw = decision.value ?? "";
    const edited = editedValue(next, product, decision.field, raw);
    if (!edited.ok) return refuse(edited.error);
    const disagreement = sourceDisagreement(product, decision.field, edited.value);
    if (disagreement && !decision.confirmed) return { ok: false, error: disagreement, needsConfirm: true };
    delete field.rangeAcceptedFor;
    field.raw = squash(raw);
    field.value = edited.value;
    field.status = "accepted";
  }
  if (field.status === "accepted") {
    // A value without its own quote still belongs to this row: use the longest line quoted for the product.
    field.quote = squash(field.quote) || FIELD_NAMES.map((f) => squash(product.fields[f].quote)).reduce((a, b) => (b.length > a.length ? b : a), "");
    if (!field.quote) return refuse("This product has no source line, so nothing can be published from it");
  }
  field.decidedBy = "person";
  if (decision.field === "category" && field.status === "accepted") {
    for (const name of ["size", "loadRating", "unitPrice"] as const) {
      const other = product.fields[name];
      if (other.value === null || other.status === "absent") continue;
      const problem = rangeProblem(name, other.value, field.value as FieldValues["category"]);
      if (other.status === "held") {
        refreshRangeWarning(other, problem);
        continue;
      }
      // Settled only if a person accepted this value under this same category's warning.
      if (!problem || other.rangeAcceptedFor === field.value) continue;
      delete other.decidedBy;
      hold(other, "range", problem);
    }
  }
  return { ok: true, products: next };
}

export function applyDecisions(products: Product[], decisions: Decision[]) {
  let current = products;
  const refused: { decision: Decision; error: string }[] = [];
  for (const decision of decisions) {
    const result = applyDecision(current, decision);
    if (result.ok) current = result.products;
    else refused.push({ decision, error: result.error });
  }
  return { products: current, refused };
}
