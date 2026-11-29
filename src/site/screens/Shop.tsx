import { useState } from "react";
import { CATEGORIES } from "../../core/schema";
import { SHOP_NAME } from "../data";
import { ProductCard } from "../parts/ProductCard";
import { filterShop } from "../search";
import { useStore } from "../store";

export function Shop() {
  const { shop, waiting } = useStore();
  const [category, setCategory] = useState("");
  const [finish, setFinish] = useState("");
  const [query, setQuery] = useState("");
  const finishes = [...new Set(shop.flatMap((p) => (p.values.finish ? [p.values.finish.toLowerCase()] : [])))].sort();
  const shown = filterShop(shop, { category, finish, query });
  return (
    <>
      <p className="eyebrow">Demo shop. Nothing is for sale.</p>
      <h1>{SHOP_NAME}</h1>
      <form role="search" className="card mt-4 grid gap-3 p-3 sm:grid-cols-3" onSubmit={(e) => e.preventDefault()}>
        <label>
          <span className="eyebrow">Search</span>
          <input type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          <span className="eyebrow">Category</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="eyebrow">Finish</span>
          <select className="input" value={finish} onChange={(e) => setFinish(e.target.value)}>
            <option value="">All finishes</option>
            {finishes.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
      </form>
      <p role="status" className="mt-3">
        {shown.length} of {shop.length} products shown. Products with values waiting for <a href="#/review">review</a>:{" "}
        {waiting.length}.
      </p>
      <ul className="mt-3 grid grid-cols-1 gap-3 min-[26rem]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {shown.map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </>
  );
}
