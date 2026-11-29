import { type FormEvent, useId, useRef, useState } from "react";
import type { Product } from "../../core/cross";
import { FIELD_LABELS, formatValue } from "../../core/format";
import type { Decision } from "../../core/pipeline";
import { FIELD_NAMES, type FieldName, REQUIRED_FIELDS } from "../../core/schema";
import { RECORDED, SUPPLIERS } from "../data";
import { useShowSource } from "../parts/SourceSheet";
import { useStore } from "../store";

function HeldField({ product, name, onDone }: { product: Product; name: FieldName; onDone: (message: string) => void }) {
  const { decide } = useStore();
  const showSource = useShowSource();
  const field = product.fields[name];
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(field.raw);
  const [problem, setProblem] = useState<{ error: string; confirm: boolean } | null>(null);
  const id = useId();
  const label = FIELD_LABELS[name];
  const who = `${label} of ${product.fields.name.raw || product.fields.sku.raw}`;

  const send = (decision: Omit<Decision, "productId" | "field">, done: string) => {
    const result = decide({ productId: product.id, field: name, ...decision });
    if (result.ok) onDone(`${done}: ${who}.`);
    else setProblem({ error: result.error, confirm: Boolean(result.needsConfirm) });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send({ action: "edit", value }, "Saved your edit");
  };

  return (
    <li className="border-t border-rule py-3">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <strong>{label}</strong>
        <span className="font-mono">{field.raw || "not given"}</span>
        {field.holds.map((h, i) => (
          <span key={i} className="tag">
            {h.check}
          </span>
        ))}
        {REQUIRED_FIELDS.includes(name) && <span className="sku">needed to publish</span>}
      </p>
      <ul className="mt-1 list-disc pl-5 text-soft">
        {field.holds.map((h, i) => (
          <li key={i}>{h.reason}</li>
        ))}
      </ul>
      {field.holds.some((h) => h.check === "duplicate") && (
        <p className="mt-1">
          Accept keeps this value for this listing. When two listings share one SKU, only one can keep it, so edit or reject
          the other. If both are one product, reject a needed value to leave a listing out. Nothing is merged.
        </p>
      )}
      <p className="quote mt-2">{field.quote || "No line on the page gives this value."}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className="button button-primary"
          disabled={field.value === null}
          onClick={() => send({ action: "accept" }, "Accepted")}
        >
          Accept{field.value === null ? "" : ` ${formatValue(name, field.value)}`}
          <span className="sr-only">, {who}</span>
        </button>
        <button type="button" className="button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          Edit<span className="sr-only">, {who}</span>
        </button>
        <button type="button" className="button" onClick={() => send({ action: "reject" }, "Rejected")}>
          Reject<span className="sr-only">, {who}</span>
        </button>
        <button
          type="button"
          className="button"
          onClick={() => showSource({ page: field.page, quote: field.quote, label: who })}
        >
          View page<span className="sr-only">, {who}</span>
        </button>
      </div>
      {editing && (
        <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={submit}>
          <div className="min-w-[12rem] flex-1">
            <label htmlFor={id} className="eyebrow">
              New value, written as on a price list
            </label>
            <input
              id={id}
              className="input"
              maxLength={200}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setProblem(null);
              }}
            />
          </div>
          <button type="submit" className="button">
            Check and save
          </button>
        </form>
      )}
      <div role="alert">
        {problem && (
          <p className="mt-2 border-2 border-accent p-2">
            {problem.error}.{" "}
            {problem.confirm && (
              <button type="button" className="button ml-2" onClick={() => send({ action: "edit", value, confirmed: true }, "Saved your edit")}>
                Save anyway
              </button>
            )}
          </p>
        )}
      </div>
    </li>
  );
}

export function Review() {
  const { waiting, removed, shop, mine, reset } = useStore();
  const [message, setMessage] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  // A decision removes the buttons that had focus, so focus moves to the result.
  const announce = (text: string) => {
    setMessage(text);
    status.current?.focus();
  };
  const inShop = new Set(shop.map((p) => p.id));
  const fields = waiting.reduce((n, p) => n + FIELD_NAMES.filter((f) => p.fields[f].status === "held").length, 0);
  return (
    <>
      <h1>Review desk</h1>
      <p className="mt-2 max-w-2xl">
        {fields} held fields on {waiting.length} products. Nothing here reaches the shop until a person decides. Your
        decisions stay in this browser.
      </p>
      <p className="sku mt-2">
        {RECORDED.note} ({RECORDED.decisions.length} decisions, {RECORDED.date}.)
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="button"
          disabled={!mine.length}
          onClick={() => {
            reset();
            announce("Your decisions were cleared.");
          }}
        >
          Reset my {mine.length} decisions
        </button>
        <a href="#/shop">See the shop ({shop.length})</a>
      </p>
      <p ref={status} tabIndex={-1} role="status" className="mt-2 min-h-6 font-semibold">
        {message}
      </p>
      {!waiting.length && <p className="card p-4">Every held field has been decided.</p>}
      <ul className="grid gap-4">
        {waiting.map((p) => (
          <li key={p.id} className="card p-4">
            <h2 className="!text-xl">{p.fields.name.raw || "Unnamed product"}</h2>
            <p className="sku">
              {p.fields.sku.raw} · {SUPPLIERS[p.supplier] ?? p.supplier} ·{" "}
              {inShop.has(p.id) ? (
                <a href={`#/product/${p.id}`}>in the shop without the held values</a>
              ) : (
                "not in the shop yet"
              )}
            </p>
            <ul className="mt-2">
              {FIELD_NAMES.filter((f) => p.fields[f].status === "held").map((f) => (
                <HeldField key={f} product={p} name={f} onDone={announce} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {removed.length > 0 && (
        <section className="mt-6" aria-labelledby="removed">
          <h2 id="removed">Not published</h2>
          <p className="text-soft">A value these products need was rejected. Reset your decisions to bring back your own.</p>
          <ul className="mt-2 list-disc pl-5">
            {removed.map((p) => (
              <li key={p.id}>
                {p.fields.name.raw || "Unnamed product"} <span className="sku">{p.fields.sku.raw}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
