import { FIELD_LABELS, formatValue } from "../../core/format";
import { FIELD_NAMES } from "../../core/schema";
import { SUPPLIERS } from "../data";
import { Drawing } from "../parts/Drawing";
import { useShowSource } from "../parts/SourceSheet";
import { useStore } from "../store";

export function ProductScreen({ id }: { id: string }) {
  const { shop } = useStore();
  const showSource = useShowSource();
  const product = shop.find((p) => p.id === id);
  if (!product) {
    return (
      <>
        <h1>Not in the shop</h1>
        <p className="mt-2">
          This product is not published. It may be waiting at the <a href="#/review">review desk</a>, or a needed value was
          rejected there.
        </p>
      </>
    );
  }
  const v = product.values;
  return (
    <>
      <p>
        <a href="#/shop">Back to the shop</a>
      </p>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <figure className="card self-start p-4">
          <Drawing category={v.category!} size={v.size!} finish={v.finish} title={v.name!} />
          <figcaption className="eyebrow mt-2">Illustration drawn from category and proportions. Not a photo.</figcaption>
        </figure>
        <div>
          <p className="sku">
            {v.sku} · {SUPPLIERS[product.supplier] ?? product.supplier}
          </p>
          <h1>{v.name}</h1>
          <p className="mt-2 font-display text-3xl font-semibold">{formatValue("unitPrice", v.unitPrice!)} each</p>
          <p className="mt-3 text-lg">{product.description.map((s) => s.text).join(" ")}</p>
          <p className="sku mt-1">
            {product.descriptionSource === "ai"
              ? "Written by AI from accepted values, then checked by code. Saved run."
              : "Plain template filled from accepted values."}
          </p>
        </div>
      </div>
      <h2 className="mt-8">Every value and its source</h2>
      <p className="text-soft">Select a value to see the page and the line it came from.</p>
      <table className="ledger mt-2">
        <thead>
          <tr>
            <th scope="col">Field</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {FIELD_NAMES.map((name) => {
            const field = product.fields[name];
            const published = v[name];
            return (
              <tr key={name}>
                <th scope="row">{FIELD_LABELS[name]}</th>
                <td>
                  {published !== undefined ? (
                    <>
                      <button
                        type="button"
                        className="value-button"
                        onClick={() =>
                          showSource({
                            page: field.page,
                            quote: field.quote,
                            label: `${FIELD_LABELS[name]}: ${formatValue(name, published)}`,
                            byPerson: Boolean(field.decidedBy),
                          })
                        }
                      >
                        {formatValue(name, published)}
                        <span className="sr-only">, {FIELD_LABELS[name]}, show source</span>
                      </button>
                      {field.decidedBy && <span className="tag ml-2">decided by a person</span>}
                    </>
                  ) : field.status === "held" ? (
                    <a href="#/review">Waiting for review</a>
                  ) : (
                    <span className="text-soft">{field.decidedBy ? "Rejected by a person" : "Not given by the source"}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
