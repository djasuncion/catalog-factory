import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { PAGES, type Page, type Row, buildKey } from "./data";

const OUT = "data/dev/pages";
const DEMO = "DEMO DATA. Invented supplier and products, not for sale.";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const each = (r: Row) => r.each ?? money(r.cents);
const pack = (r: Row) => r.pack ?? money(r.cents * r.qty);
const table = (head: string[], body: string) =>
  `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>`;
const tr = (cells: string[]) => `<tr>${cells.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`;
const notes = (p: Page) => `<footer>${p.notes.map((n) => `<p>${esc(n)}</p>`).join("")}</footer>`;

function quillmarsh(p: Page): string {
  const body = p.rows
    .map((r) => tr([r.sku, r.name, r.category, r.material, r.finish, r.size, String(r.qty), r.load, each(r), pack(r)]))
    .join("");
  return `<style>
    body{font:17px/1.5 Arial,sans-serif;color:#222;margin:48px;width:1500px}
    h1{font-size:30px;margin:0} table{border-collapse:collapse;width:100%;margin:24px 0}
    th{text-align:left;background:#e6ebef;padding:8px} td{padding:8px;border-bottom:1px solid #ccd}
  </style><h1>Quillmarsh Fittings</h1><p>Trade price list. ${DEMO}</p>${table(
    ["SKU", "Product", "Category", "Material", "Finish", "Size", "Pack qty", "Load rating", "Unit price", "Pack price"],
    body,
  )}${notes(p)}`;
}

function tobrun(p: Page): string {
  const groups = [...new Set(p.rows.map((r) => r.category))];
  const body = groups
    .map((g) => {
      const heading = `<tr><th colspan="9">${g[0]?.toUpperCase()}${g.slice(1)}</th></tr>`;
      const rows = p.rows
        .filter((r) => r.category === g)
        .map((r) => {
          const size = r.second ? `${r.size} (${r.second})` : r.size;
          return tr([r.sku, r.name, r.material, r.finish, size, String(r.qty), r.load, each(r), pack(r)]);
        });
      return heading + rows.join("");
    })
    .join("");
  return `<style>
    body{font:14px/1.25 Georgia,serif;color:#111;margin:32px;width:980px}
    h1{font-size:20px;margin:0} table{border-collapse:collapse;width:100%;margin:10px 0}
    th{text-align:left;padding:3px 5px;border-bottom:1px solid #000} td{padding:2px 5px;border-bottom:1px dotted #999}
    tbody th{font-style:italic;padding-top:10px}
  </style><h1>Tobrun Metalworks</h1><p>Price list. ${DEMO}</p>${table(
    ["No.", "Item", "Material", "Finish", "Size", "Qty", "Load", "Each", "Pack"],
    body,
  )}${notes(p)}`;
}

function ossenby(p: Page): string {
  const body = p.rows
    .map((r) => tr([r.sku, r.name, r.category, r.material, r.finish, r.size, String(r.qty), each(r), pack(r), r.load]))
    .join("");
  return `<style>
    body{font:19px/1.4 "Courier New",monospace;color:#1c1a18;background:#f3ecdc;margin:0;padding:50px;width:1560px}
    h1{font-size:28px;margin:0} table{border-collapse:collapse;width:100%;margin:20px 0}
    th{text-align:left;padding:7px;border:1px solid #555} td{padding:7px;border:1px solid #777}
  </style><h1>Ossenby Supply</h1><p>${DEMO}</p>${table(
    ["Code", "Description", "Category", "Material", "Finish", "Size", "Per pack", "Each", "Pack price", "Max load"],
    body,
  )}${notes(p)}`;
}

// Fixed seed, so rendering the same page twice gives the same photo noise.
function randomFrom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

async function photo(png: Buffer, index: number): Promise<Buffer> {
  const angled = await sharp(png)
    .affine([1, 0.018, -0.012, 1], { background: "#6b6257" })
    .rotate(index % 2 === 0 ? 2.2 : -1.8, { background: "#6b6257" })
    .blur(0.7)
    .toBuffer();
  const { data, info } = await sharp(angled).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const random = randomFrom(index + 41);
  for (let i = 0; i < data.length; i += info.channels) {
    const x = ((i / info.channels) % info.width) / info.width;
    const shade = 1.04 - 0.22 * x;
    const noise = (random() - 0.5) * 38;
    for (let c = 0; c < info.channels; c++) {
      data[i + c] = Math.max(0, Math.min(255, (data[i + c] ?? 0) * shade + noise));
    }
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .png({ palette: true, colours: 64 })
    .toBuffer();
}

const layouts: Record<string, (p: Page) => string> = { quillmarsh, tobrun, ossenby };

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const tab = await browser.newPage();
  for (const [index, p] of PAGES.entries()) {
    const layout = layouts[p.supplier];
    if (!layout) throw new Error(`No layout for ${p.supplier}`);
    await tab.setContent(`<!doctype html><meta charset="utf-8">${layout(p)}`);
    const body = tab.locator("body");
    const box = await body.boundingBox();
    if (!box) throw new Error(`Nothing rendered for ${p.file}`);
    await tab.setViewportSize({ width: Math.ceil(box.x + box.width) + 48, height: Math.ceil(box.y + box.height) + 48 });
    const png = await tab.screenshot({ fullPage: true });
    await writeFile(`${OUT}/${p.file}`, p.supplier === "ossenby" ? await photo(png, index) : png);
  }
} finally {
  await browser.close();
}
await writeFile("data/dev/key.json", `${JSON.stringify(buildKey(), null, 2)}\n`);
console.log(`${PAGES.length} pages, ${PAGES.reduce((n, p) => n + p.rows.length, 0)} products`);
