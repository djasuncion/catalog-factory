import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { fieldNames, limits, notes, products, suppliersMd, type FieldName, type Product, type SupplierId } from "./data";

const holdout = fileURLToPath(new URL("..", import.meta.url));
const root = fileURLToPath(new URL("../../..", import.meta.url));
const names: Record<SupplierId, string> = { quillmarsh: "Quillmarsh Fittings", tobrun: "Tobrun Metalworks", ossenby: "Ossenby Supply" };

const value = (p: Product, f: FieldName): string | number | [number, number] | null => {
  const raw = { sku: p.sku, name: p.name, category: p.category, material: p.material, finish: p.finish, size: p.size, packQuantity: p.pack, unitPrice: p.unit, loadRating: p.load }[f];
  return raw === "" ? null : raw;
};

const key = {
  products: products.map((p) => ({
    id: p.id,
    supplier: p.supplier,
    fields: Object.fromEntries(
      fieldNames.map((f) => {
        const planted = p.planted[f] ?? null;
        return [f, { expected: planted ? "hold" : (value(p, f) ?? "absent"), page: p.page, planted }];
      }),
    ),
  })),
};

function validate(): void {
  assert.equal(products.length, 20);
  const counts: Record<string, number> = {};
  for (const p of products) {
    for (const f of fieldNames) {
      const planted = p.planted[f];
      if (planted) counts[planted] = (counts[planted] ?? 0) + 1;
      const v = value(p, f);
      if (f !== "finish" && f !== "loadRating" && v === null) assert.ok(planted === "required" || planted === "unit", `${p.id} ${f}`);
      for (const n of [v].flat()) if (typeof n === "number") assert.ok(Number.isInteger(n));
    }
    const l = limits[p.category];
    const inside = (n: number, [lo, hi]: [number, number], s: number) => n >= lo * s && n <= hi * s;
    if (p.size) assert.equal(p.size.every((n) => inside(n, l.size, 1000)), p.planted.size !== "range", `${p.id} size`);
    if (p.load !== null) assert.equal(inside(p.load, l.load, 1000), p.planted.loadRating !== "range", `${p.id} load`);
    if (p.unit) assert.equal(inside(p.unit, l.price, 100), p.planted.unitPrice !== "range", `${p.id} price`);
    if (p.unit && p.pack && p.packPrice !== null) assert.equal(p.unit * p.pack === p.packPrice, p.planted.unitPrice !== "price", `${p.id} pack`);
  }
  const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const traits = (p: Product) => [p.category, p.material, p.finish, p.size].join("|");
  for (const [i, a] of products.entries())
    for (const b of products.slice(i + 1)) {
      const alike = plain(a.sku) === plain(b.sku) || traits(a) === traits(b);
      if (alike) assert.ok([a, b].every((p) => p.planted.sku === "duplicate" && p.planted.name === "duplicate"), `${a.id} ${b.id}`);
    }
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  assert.ok(total >= 20 && 180 - total >= 140);
  assert.equal(Object.keys(counts).length, 6);
  const perSupplier = Object.keys(names).map((s) => `${s} ${products.filter((p) => p.supplier === s).length}`);
  console.log(perSupplier.join(", "), "| entries", products.length * fieldNames.length, "| planted", total, counts, "| clean", 180 - total);
}

const money = (n: number | null) => (n === null ? "" : `$${(n / 100).toFixed(2)}`);
const row = (cells: (string | number | null)[], tag = "td") => `<tr>${cells.map((c) => `<${tag}>${c ?? ""}</${tag}>`).join("")}</tr>`;

function body(s: SupplierId, rows: Product[]): string {
  if (s === "quillmarsh")
    return (
      row(["SKU", "Product", "Category", "Material", "Finish", "Size", "Pack qty", "Load rating", "Unit price", "Pack price"], "th") +
      rows.map((p) => row([p.sku, p.name, p.category, p.material, p.finish, p.sizeText, p.pack, p.loadText, money(p.unit), money(p.packPrice)])).join("")
    );
  if (s === "ossenby")
    return (
      row(["Code", "Description", "Category", "Material", "Finish", "Size", "Per pack", "Each", "Pack price", "Max load"], "th") +
      rows.map((p) => row([p.sku, p.name, p.category, p.material, p.finish, p.sizeText, p.pack, money(p.unit), money(p.packPrice), p.loadText])).join("")
    );
  let last = "";
  const lines = rows.map((p) => {
    const head = p.category === last ? "" : `<tr><td class="cat" colspan="9">${p.category.charAt(0).toUpperCase()}${p.category.slice(1)}</td></tr>`;
    last = p.category;
    return head + row([p.sku, p.name, p.material, p.finish, p.sizeText, p.pack, p.loadText, money(p.unit), money(p.packPrice)]);
  });
  return row(["No.", "Item", "Material", "Finish", "Size", "Qty", "Load", "Each", "Pack"], "th") + lines.join("");
}

const css: Record<SupplierId, string> = {
  quillmarsh: "body{width:1240px;background:#fff;font:16px Arial}.s{padding:48px}h1{color:#234}th{background:#234;color:#fff}th,td{padding:12px 9px;border-bottom:1px solid #bbb}",
  tobrun: "body{width:860px;background:#f7f3e6;font:13px/1.15 'Times New Roman',serif}.s{padding:22px}h1{margin:0;font-size:22px}th,td{padding:3px 5px;border:1px solid #998}.cat{background:#ddd5bb;font-weight:bold}",
  ossenby: "body{width:1500px;background:#5b4a3a;font:20px Georgia,serif}.p{padding:70px 90px;perspective:2200px}.s{background:#f3efe2;padding:45px;transform:rotateX(9deg) rotateY(-5deg) rotateZ(2deg)}th,td{padding:15px 8px;border-bottom:2px solid #777}",
};

async function photo(png: Buffer, seed: number): Promise<Buffer> {
  const { data, info } = await sharp(png).removeAlpha().blur(0.7).raw().toBuffer({ resolveWithObject: true });
  let s = seed;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < data.length; i += info.channels) {
    const x = (i / info.channels) % info.width;
    const shade = 0.82 + 0.16 * (x / info.width);
    const noise = (random() + random() - 1) * 34;
    for (let c = 0; c < info.channels; c++) data[i + c] = Math.max(0, Math.min(255, (data[i + c] ?? 0) * shade + noise));
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .png({ palette: true, colours: 64, dither: 0 })
    .toBuffer();
}

async function main(): Promise<void> {
  validate();
  mkdirSync(`${holdout}/pages`, { recursive: true });
  writeFileSync(`${holdout}/key.json`, `${JSON.stringify(key, null, 2)}\n`);
  writeFileSync(`${root}/data/suppliers.md`, suppliersMd);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1.5, viewport: { width: 1500, height: 300 } });
    for (const [i, file] of [...new Set(products.map((p) => p.page))].entries()) {
      const rows = products.filter((p) => p.page === file);
      const s = rows[0]?.supplier;
      if (!s) continue;
      await page.setContent(
        `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0}table{border-collapse:collapse;width:100%}th,td{text-align:left;white-space:nowrap}.d{font-weight:bold;color:#a11}${css[s]}</style><div class="p"><div class="s"><h1>${names[s]}</h1><p class="d">DEMO DATA. Invented company and products.</p><table>${body(s, rows)}</table><div>${(notes[file] ?? []).map((n) => `<p>${n}</p>`).join("")}</div></div></div>`,
      );
      const shot = await page.locator("body").screenshot();
      writeFileSync(`${holdout}/pages/${file}`, s === "ossenby" ? await photo(shot, 1000 + i) : shot);
    }
  } finally {
    await browser.close();
  }
}

await main();
