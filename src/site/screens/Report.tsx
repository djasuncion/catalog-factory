import scores from "../../../data/runs/scores.json";
import { FIELD_LABELS } from "../../core/format";
import type { Tally } from "../../core/scoring";
import { FIELD_NAMES } from "../../core/schema";
import type { SavedScores } from "../../pipeline/savedScores";
import { SUPPLIERS } from "../data";
import { markValue, setTitle } from "../scores";

const LIMITS = [
  "The quote check proves a value matches the line the reader quoted, not that the line matches the picture. Only the answer key tests that.",
  "All pages and products are invented and rendered by code. Real supplier files are messier.",
  "The development pages and the checks have the same author, so a development score says little about new pages.",
  "The unseen set was written by a separate AI agent inside this build and is public in the repository. It is a process guard, not secrecy.",
  "With about 180 unseen fields, one error is about 0.6%. No finer precision is claimed.",
  "The description rule blocks unsupported numbers, units, materials, finishes, categories and listed claims. It cannot catch every possible claim.",
];

function Counts({ caption, rows }: { caption: string; rows: [string, Tally][] }) {
  return (
    <div className="scroll-x mt-4" tabIndex={0} role="group" aria-label={caption}>
      <table className="ledger">
        <caption className="eyebrow text-left">{caption}</caption>
        <thead>
          <tr>
            {["", "Right", "Wrong", "Blank", "Fields"].map((h, i) => (
              <th key={i} scope="col">
                {h || <span className="sr-only">Group</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, t]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{t.right}</td>
              <td>{t.wrong}</td>
              <td>{t.blank}</td>
              <td>{t.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Report() {
  const { sets } = scores as unknown as SavedScores;
  return (
    <>
      <h1>Scores and misses</h1>
      <p className="mt-2 max-w-2xl">
        Every field is compared with an answer key before any person decides. Right: the published value matches. Wrong: it
        differs. Blank: held for a person, or left empty although the source has a value. These numbers come from the score
        command.
      </p>
      {sets.map((s) => (
        <section key={s.set} className="mt-8 border-t-2 border-ink pt-4" aria-labelledby={`set-${s.set}`}>
          <h2 id={`set-${s.set}`}>{setTitle(s.set)}</h2>
          {s.status === "not run" ? (
            <p className="mt-2">Not run yet. It is read once, after the rules are frozen.</p>
          ) : (
            <>
              <p className="sku">
                Read by {s.model} on {s.date}. {s.passed ? "All marks met." : "One or more marks missed."}
              </p>
              <div className="scroll-x" tabIndex={0} role="group" aria-label={`Pass marks, ${setTitle(s.set)}`}>
                <table className="ledger mt-3">
                  <thead>
                    <tr>
                      {["Measure", "Result", "Mark", "Verdict"].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s.marks.map((m) => (
                      <tr key={m.id}>
                        <th scope="row">{m.label}</th>
                        <td>{markValue(m.count, m.of)}</td>
                        <td>{m.limit}</td>
                        <td>{m.pass ? "Met" : <span className="tag">Missed</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {s.score.extraRows > 0 && (
                <p className="mt-2">
                  Rows read that the key does not have: {s.score.extraRows}, with {s.score.invented} published fields counted as
                  wrong.
                </p>
              )}
              <Counts
                caption="By supplier"
                rows={Object.entries(s.score.bySupplier).map(([k, t]) => [SUPPLIERS[k] ?? k, t])}
              />
              <Counts caption="By field" rows={FIELD_NAMES.map((f) => [FIELD_LABELS[f], s.score.byField[f]])} />
            </>
          )}
        </section>
      ))}
      <section className="mt-8 border-t-2 border-ink pt-4" aria-labelledby="limits">
        <h2 id="limits">Limits</h2>
        <ul className="mt-2 max-w-3xl list-disc pl-5">
          {LIMITS.map((l) => (
            <li key={l} className="mt-1">
              {l}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
