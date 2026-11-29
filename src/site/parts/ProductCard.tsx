import { formatPrice, formatSize } from "../../core/format";
import { SUPPLIERS } from "../data";
import type { ShopProduct } from "../model";
import { Drawing } from "./Drawing";

export function ProductCard({ product, heading = "h2" }: { product: ShopProduct; heading?: "h2" | "h3" }) {
  const v = product.values;
  const Heading = heading;
  return (
    <article className="card flex h-full flex-col p-3">
      <Drawing category={v.category!} size={v.size!} finish={v.finish} title={v.name!} />
      <p className="eyebrow mt-2">Illustration</p>
      <Heading className="mt-1 !text-lg">
        <a href={`#/product/${product.id}`}>{v.name}</a>
      </Heading>
      <p className="sku">{v.sku}</p>
      <p className="mt-1 text-sm text-soft">
        {v.material}
        {v.finish ? `, ${v.finish}` : ""} · {formatSize(v.size!)}
      </p>
      <p className="mt-auto flex items-baseline justify-between gap-2 border-t border-rule pt-2">
        <span>
          <span className="font-display text-xl font-semibold">{formatPrice(v.unitPrice!)}</span>
          <span className="sku"> each</span>
        </span>
        <span className="sku">pack of {v.packQuantity}</span>
      </p>
      <p className="sku">{SUPPLIERS[product.supplier] ?? product.supplier}</p>
    </article>
  );
}
