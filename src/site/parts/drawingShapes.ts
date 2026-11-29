import type { FieldValues } from "../../core/schema";

export type Shape =
  | { kind: "path"; d: string; filled?: boolean }
  | { kind: "circle"; cx: number; cy: number; r: number };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const path = (d: string, filled = false): Shape => ({ kind: "path", d, filled });
const hole = (cx: number, cy: number, r = 3.5): Shape => ({ kind: "circle", cx, cy, r });
const rect = (x: number, y: number, w: number, h: number, filled = false) =>
  path(`M${x} ${y}h${w}v${h}h${-w}Z`, filled);

// Everything is drawn inside a 200 by 150 box. Proportions follow the two printed dimensions.
function frame([a, b]: FieldValues["size"], maxW: number, maxH: number) {
  const ratio = clamp(a / b, 0.25, 8);
  const w = ratio >= maxW / maxH ? maxW : maxH * ratio;
  const h = w / ratio;
  return { w, h: clamp(h, 14, maxH), x: 100 - w / 2, y: 75 - clamp(h, 14, maxH) / 2 };
}

function hinge(size: FieldValues["size"]): Shape[] {
  const { x, y, w, h } = frame(size, 150, 104);
  const leaf = w / 2 - 5;
  const holes = [x + leaf * 0.5, x + w - leaf * 0.5].flatMap((cx) =>
    [0.25, 0.75].map((t) => hole(cx, y + h * t, clamp(h / 18, 2, 4))),
  );
  const knuckles = [0, 1, 2, 3, 4].map((i) => rect(95, y + (h / 5) * i, 10, h / 5, i % 2 === 0));
  return [rect(x, y, leaf, h, true), rect(x + w - leaf, y, leaf, h, true), ...knuckles, ...holes];
}

function hook(size: FieldValues["size"]): Shape[] {
  const reach = clamp((size[1] / size[0]) * 90, 26, 70);
  const x = 100 - reach / 2;
  return [
    rect(x - 14, 22, 16, 100, true),
    path(`M${x + 2} 62 C ${x + reach} 62 ${x + reach + 14} 100 ${x + reach - 6} 112 C ${x + reach - 24} 122 ${x + reach - 34} 104 ${x + reach - 22} 94`),
    path(`M${x + 2} 76 C ${x + reach - 16} 76 ${x + reach - 2} 96 ${x + reach - 12} 102 C ${x + reach - 20} 107 ${x + reach - 26} 100 ${x + reach - 22} 94`),
    hole(x - 6, 36),
    hole(x - 6, 108),
  ];
}

function handle(size: FieldValues["size"]): Shape[] {
  const { w, x } = frame(size, 160, 90);
  const rise = clamp((size[1] / size[0]) * w, 22, 70);
  const base = 75 + rise / 2;
  const top = base - rise;
  return [
    path(`M${x} ${base} V${top + 14} Q${x} ${top} ${x + 16} ${top} H${x + w - 16} Q${x + w} ${top} ${x + w} ${top + 14} V${base} H${x + w - 12} V${top + 18} Q${x + w - 12} ${top + 12} ${x + w - 20} ${top + 12} H${x + 20} Q${x + 12} ${top + 12} ${x + 12} ${top + 18} V${base} Z`, true),
    rect(x - 5, base, 22, 7),
    rect(x + w - 17, base, 22, 7),
  ];
}

function bracket(size: FieldValues["size"]): Shape[] {
  const ratio = clamp(size[1] / size[0], 0.14, 1);
  const w = 130;
  const h = clamp(w * ratio, 20, 110);
  const x = 35;
  const y = 75 - h / 2;
  const t = 12;
  const shapes = [path(`M${x} ${y} H${x + t} V${y + h - t} H${x + w} V${y + h} H${x} Z`, true)];
  if (h > 50) shapes.push(path(`M${x + t} ${y + 14} L${x + w - 22} ${y + h - t}`), hole(x + 6, y + 12));
  return [...shapes, hole(x + w * 0.45, y + h - 6, 3), hole(x + w - 12, y + h - 6, 3), hole(x + 6, y + h - 6, 3)];
}

const DRAW: Record<FieldValues["category"], (size: FieldValues["size"]) => Shape[]> = { hinge, hook, handle, bracket };

export const drawingShapes = (category: FieldValues["category"], size: FieldValues["size"]) => DRAW[category](size);
