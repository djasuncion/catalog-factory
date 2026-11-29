export type Planted = "required" | "price" | "unit" | "range" | "duplicate" | "conflict";
export type SupplierId = "quillmarsh" | "tobrun" | "ossenby";
export type Category = "hinge" | "hook" | "handle" | "bracket";
export const fieldNames = ["sku", "name", "category", "material", "finish", "size", "packQuantity", "unitPrice", "loadRating"] as const;
export type FieldName = (typeof fieldNames)[number];
export interface Product {
  id: string;
  supplier: SupplierId;
  page: string;
  sku: string;
  name: string;
  category: Category;
  material: string;
  finish: string;
  sizeText: string;
  size: [number, number] | null;
  pack: number | null;
  unit: number | null;
  packPrice: number | null;
  loadText: string;
  load: number | null;
  planted: Partial<Record<FieldName, Planted>>;
}

// Inclusive bounds: size applies to each dimension (mm), load is kg, price is unit price in dollars.
export const limits: Record<Category, { size: [number, number]; load: [number, number]; price: [number, number] }> = {
  hinge: { size: [15, 250], load: [1, 100], price: [0.5, 40] },
  hook: { size: [8, 200], load: [0.5, 50], price: [0.2, 25] },
  handle: { size: [10, 450], load: [2, 80], price: [1, 60] },
  bracket: { size: [15, 500], load: [2, 200], price: [0.5, 80] },
};

type Row = [string, string, Category, string, string, string, [number, number] | null, number | null, number | null, number | null, string, number | null, Product["planted"]?];
const make = (supplier: SupplierId, pageNo: number, start: number, rows: Row[]): Product[] =>
  rows.map((r, i) => ({
    id: `h${String(start + i).padStart(2, "0")}`,
    supplier,
    page: `${supplier}-${pageNo}.png`,
    sku: r[0], name: r[1], category: r[2], material: r[3], finish: r[4], sizeText: r[5], size: r[6],
    pack: r[7], unit: r[8], packPrice: r[9], loadText: r[10], load: r[11], planted: r[12] ?? {},
  }));
const dup = { sku: "duplicate", name: "duplicate" } as const;

export const products: Product[] = [
  ...make("quillmarsh", 1, 1, [
    ["QM-3107-S", "Loose pin hinge", "hinge", "stainless steel", "brushed", "90 x 64 mm", [90000, 64000], 2, 285, 570, "18 kg", 18000],
    ["QM-3122-B", "Cranked cabinet hinge", "hinge", "zinc alloy", "black", "58 x 42 mm", [58000, 42000], 4, 195, 820, "", null, { unitPrice: "price" }],
    ["QM-5204-N", "Double coat hook", "hook", "solid brass", "satin", "85 x 38 mm", [85000, 38000], 1, 640, 640, "9 kg", 9000, { unitPrice: "conflict" }],
    ["QM-5219-W", "Rail hook", "hook", "mild steel", "white", "620 x 30 mm", [620000, 30000], 10, 115, 1150, "6 kg", 6000, { size: "range" }],
  ]),
  ...make("quillmarsh", 2, 5, [
    ["QM-7330-K", "Arched pull handle", "handle", "aluminum", "anodized", "160 x 32 mm", [160000, 32000], 2, 525, 1050, "20 kg", 20000, dup],
    ["QM-7348-P", "Bow handle", "handle", "", "polished", "128 x 28 mm", [128000, 28000], 2, 360, 720, "15 kg", 15000, { material: "required" }],
    ["QM-9016-G", "Shelf bracket", "bracket", "mild steel", "galvanized", "200 x 150 mm", [200000, 150000], 2, 475, 950, "45 kg", 45000, { finish: "conflict" }],
  ]),
  ...make("tobrun", 1, 8, [
    ["T4-118", "Strap hinge", "hinge", "mild steel", "zinc plated", "6 x 1 1/2 in", [152400, 38100], 2, 330, 660, "25 kg", 25000, dup],
    ["T4 118", "Strap hinges", "hinge", "mild steel", "zinc plated", "6 x 1 1/2 in", [152400, 38100], 2, 330, 660, "25 kg", 25000, dup],
    ["T4-263", "Cup hook", "hook", "solid brass", "", "1 x 1/2 in (25.4 x 12.7 mm)", [25400, 12700], 20, 45, 900, "1.5 kg", 1500],
    ["T4-307", "Ceiling hook", "hook", "mild steel", "black", "2 1/2 x 1 in (71.5 x 25.4 mm)", [63500, 25400], 6, 120, 720, "900 kg", 900000, { size: "unit", loadRating: "range" }],
  ]),
  ...make("tobrun", 2, 12, [
    ["T4-440", "Flush handle", "handle", "stainless steel", "satin", "12,5 x 4,5 cm", [125000, 45000], null, 790, null, "", null, { packQuantity: "required" }],
    ["T4-512", "Gusset bracket", "bracket", "mild steel", "white", "90 x 70", null, 4, 215, 860, "30 kg", 30000, { size: "unit" }],
    ["T4-538", "Angle bracket", "bracket", "aluminum", "", "4 x 3 in", [101600, 76200], 8, 0, 0, "18 kg", 18000, { unitPrice: "price", material: "conflict" }],
  ]),
  ...make("ossenby", 1, 15, [
    ["OS.214A", "Butterfly hinge", "hinge", "solid brass", "antique", "50 x 38 mm", [50000, 38000], 2, null, null, "6 kg", 6000, { unitPrice: "required" }],
    ["OS.229C", "Continuous hinge", "hinge", "stainless steel", "polished", "180 x 40 mm", [180000, 40000], 1, 960, 960, "22 kg", 22000, { loadRating: "conflict" }],
    ["OS.451D", "Arched pull handles", "handle", "aluminum", "anodized", "160 x 32 mm", [160000, 32000], 2, 510, 1020, "20 kg", 20000, dup],
  ]),
  ...make("ossenby", 2, 18, [
    ["OS.468F", "Robe hook", "hook", "zinc alloy", "polished", "60 x 45 mm", [60000, 45000], 2, 9600, 19200, "8", null, { unitPrice: "range", loadRating: "unit" }],
    ["OS.702H", "Folding bracket", "bracket", "stainless steel", "brushed", "300 x 165 mm", [300000, 165000], 2, 1425, 2805, "60 kg", 60000, { unitPrice: "price" }],
    ["OS.716J", "Corner bracket", "bracket", "mild steel", "black", "", null, 4, 160, 640, "", null, { size: "required" }],
  ]),
];

export const notes: Record<string, string[]> = {
  "quillmarsh-1.png": ["Supplied boxed, without screws."],
  "quillmarsh-2.png": ["QM-9016-G: finish powder coated.", "QM-5204-N: unit price $7.10."],
  "tobrun-1.png": ["Trade terms apply."],
  "tobrun-2.png": ["T4-538: material mild steel."],
  "ossenby-1.png": ["OS.229C: max load 35 kg."],
  "ossenby-2.png": ["Screws are not included."],
};

export const suppliersMd = `# Suppliers

Demo data. The suppliers are invented. Names were checked with a web search on 2026-11-29 and no hardware firm with the name was found.

All prices are US dollars. An empty cell means the supplier does not give the value. Material and finish are printed as plain words. Notes may appear below the rows and can refer to any product of that supplier. Every page is marked as demo data.

## Quillmarsh Fittings (\`quillmarsh\`)

Tidy PDF-style table, clean sans-serif, one product per row. Columns: SKU, Product, Category, Material, Finish, Size, Pack qty, Load rating, Unit price, Pack price. Size is \`A x B mm\`, load is \`N kg\`, prices are \`$0.00\`. SKUs look like \`QM-nnnn-L\`.

## Tobrun Metalworks (\`tobrun\`)

Dense price list in small serif type, narrow rows, grouped under category headings (Hinge, Hook, Handle, Bracket). Columns: No., Item, Material, Finish, Size, Qty, Load, Each, Pack. Units are mixed: inches with fractions, mm, or cm, sometimes with a decimal comma. Some rows print a second size in brackets; the first printed size is primary. Load is in kg. SKUs look like \`T4-nnn\`.

## Ossenby Supply (\`ossenby\`)

Angled, noisy photo of a printed sheet. Columns: Code, Description, Category, Material, Finish, Size, Per pack, Each, Pack price, Max load. Size is \`A x B mm\`, load is \`N kg\`. SKUs look like \`OS.nnnL\`.

## Category limits

Bounds are inclusive. Size limits apply to each printed dimension. Price limits apply to the unit price.

| Category | Size (mm) | Load (kg) | Unit price ($) |
|---|---|---|---|
${Object.entries(limits).map(([c, l]) => `| ${c} | ${l.size.join(" to ")} | ${l.load.join(" to ")} | ${l.price.map((v) => v.toFixed(2)).join(" to ")} |`).join("\n")}
`;
