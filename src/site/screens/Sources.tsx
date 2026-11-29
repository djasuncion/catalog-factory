import { formatValue } from "../../core/format";
import { type FieldName, FIELD_NAMES } from "../../core/schema";
import { PAGE_FILES, SUPPLIERS, pageUrl } from "../data";
import { useShowSource } from "../parts/SourceSheet";
import { useStore } from "../store";

const COLUMNS: [FieldName, string][] = [
  ["sku", "SKU"],
  ["name", "Name"],
  ["size", "Size"],
  ["unitPrice", "Each"],
];

export function Sources() {
  const { products, shop, removed } = useStore();
  const showSource = useShowSource();
  const inShop = new Set(shop.map((p) => p.id));
  const gone = new Set(removed.map((p) => p.id));
  return (
    <>
      <h1>Supplier pages</h1>
      <p className="mt-2 max-w-2xl">
        {PAGE_FILES.length} invented pages from three invented suppliers, with the rows the saved AI run read from each.
      </p>
      {PAGE_FILES.map((file) => {
        const rows = products.filter((p) => p.fields.sku.page === file);
        const supplier = SUPPLIERS[rows[0]?.supplier ?? ""] ?? "Supplier";
        return (
          <section key={file} className="mt-10 border-t-2 border-ink pt-4" aria-labelledby={`page-${file}`}>
            <h2 id={`page-${file}`}>
              {supplier} <span className="sku">{file}</span>
            </h2>
            <img src={pageUrl(file)} alt={`Price page ${file} from ${supplier}`} className="card mt-3 w-full" loading="lazy" />
            <p className="mt-1">
              <a href={pageUrl(file)} target="_blank" rel="noreferrer">
                Open {file} full size
              </a>
            </p>
            <p className="sku mt-3 sm:hidden">Scroll the table sideways for every column.</p>
            <div className="scroll-x mt-3" tabIndex={0} role="group" aria-label={`Rows read from ${file}`}>
              <table className="ledger min-w-[40rem]">
                <thead>
                  <tr>
                    {COLUMNS.map(([, label]) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const held = FIELD_NAMES.filter((f) => p.fields[f].status === "held").length;
                    return (
                      <tr key={p.id}>
                        {COLUMNS.map(([field, label]) => {
                          const f = p.fields[field];
                          const text = f.status === "accepted" ? formatValue(field, f.value!) : f.raw || "none";
                          const mark =
                            f.status === "held" ? "held" : f.decidedBy ? (f.status === "absent" ? "rejected" : "decided") : "";
                          return (
                            <td key={field}>
                              <button
                                type="button"
                                className="value-button"
                                onClick={() =>
                                  showSource({ page: f.page, quote: f.quote, label: `${label}: ${text}`, byPerson: Boolean(f.decidedBy) })
                                }
                              >
                                {text}
                                <span className="sr-only">, {label}, show source</span>
                              </button>
                              {mark && <span className="tag ml-2">{mark}</span>}
                            </td>
                          );
                        })}
                        <td>
                          {inShop.has(p.id) ? (
                            <a href={`#/product/${p.id}`}>In the shop</a>
                          ) : gone.has(p.id) ? (
                            "Not published: a needed value was rejected"
                          ) : (
                            <a href="#/review">Waiting</a>
                          )}
                          {held > 0 && <span className="sku ml-2">{held} held</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </>
  );
}
