import type { ShopProduct } from "./model";

export type Filters = { category: string; finish: string; query: string };

// Search looks only at published values, so a held value can never be found.
export function filterShop(shop: ShopProduct[], { category, finish, query }: Filters): ShopProduct[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return shop.filter((p) => {
    const v = p.values;
    const text = [v.name, v.sku, v.category, v.material, v.finish].filter(Boolean).join(" ").toLowerCase();
    return (
      (!category || v.category === category) &&
      (!finish || v.finish?.toLowerCase() === finish) &&
      words.every((w) => text.includes(w))
    );
  });
}
