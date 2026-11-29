import scores from "../../../data/runs/scores.json";
import { PAGE_FILES, SETS, SHOP_NAME, SUPPLIERS, pageUrl } from "../data";
import { ProductCard } from "../parts/ProductCard";
import { scoreLine } from "../scores";
import { useStore } from "../store";

// The angled photo of a printed sheet shows the idea best.
const FEATURE = PAGE_FILES.find((f) => f.startsWith("ossenby")) ?? PAGE_FILES[0]!;

export function Start() {
  const { shop, waiting, products } = useStore();
  const made = shop.filter((p) => p.fields.sku.page === FEATURE).slice(0, 4);
  const run = SETS[0]!.read;
  return (
    <>
      <p className="eyebrow">{SHOP_NAME} · catalog factory</p>
      <h1 className="mt-1">Supplier mess in. Shop out.</h1>
      <p className="mt-3 max-w-2xl text-lg">
        AI reads supplier price pages. Plain code checks every price, unit and duplicate. Anything doubtful waits for a
        person, and every value in the shop points back to its source line.
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="from" className="self-start lg:sticky lg:top-4">
          <h2 id="from">A supplier sends this</h2>
          <figure className="card mt-3 p-2">
            <img src={pageUrl(FEATURE)} alt={`Price sheet from ${SUPPLIERS.ossenby}, photographed at an angle`} className="w-full" />
            <figcaption className="sku mt-2">
              {FEATURE} · invented supplier ·{" "}
              <a href={pageUrl(FEATURE)} target="_blank" rel="noreferrer">
                open full size
              </a>
            </figcaption>
          </figure>
        </section>
        <section aria-labelledby="to">
          <h2 id="to">The shop gets this</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3">
            {made.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} heading="h3" />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="mt-6 flex flex-wrap gap-3">
        <a className="button button-primary" href="#/review">
          Review {waiting.length} held products
        </a>
        <a className="button" href="#/shop">
          Browse {shop.length} products
        </a>
        <a className="button" href="#/sources">
          See all {PAGE_FILES.length} pages
        </a>
      </p>
      <dl className="card mt-6 grid gap-4 p-4 sm:grid-cols-3">
        <div>
          <dt className="eyebrow">Replay</dt>
          <dd>
            Pages were read by {run.model} on {run.date} and saved. No AI runs in your browser.
          </dd>
        </div>
        <div>
          <dt className="eyebrow">Live</dt>
          <dd>
            The checks, review desk and shop run here: {products.length} products read, {shop.length} in the shop.
          </dd>
        </div>
        <div>
          <dt className="eyebrow">Score</dt>
          <dd>
            {scoreLine(scores)} <a href="#/report">Read the report</a>
          </dd>
        </div>
      </dl>
    </>
  );
}
