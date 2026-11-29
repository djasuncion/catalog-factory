import type { CATEGORIES } from "./schema";

type Bounds = readonly [min: number, max: number];

// The table in data/suppliers.md, in micrometers, grams and cents. Bounds are inclusive.
export const LIMITS: Record<(typeof CATEGORIES)[number], { size: Bounds; load: Bounds; price: Bounds }> = {
  hinge: { size: [15_000, 250_000], load: [1_000, 100_000], price: [50, 4_000] },
  hook: { size: [8_000, 200_000], load: [500, 50_000], price: [20, 2_500] },
  handle: { size: [10_000, 450_000], load: [2_000, 80_000], price: [100, 6_000] },
  bracket: { size: [15_000, 500_000], load: [2_000, 200_000], price: [50, 8_000] },
};

// How far a printed metric and imperial pair may differ.
export const SIZE_TOLERANCE_UM = 1_000;
