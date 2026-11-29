# Spec: Catalog Factory, V1

Status: Approved (owner, 2026-11-29)

Markers: **[owner]** chosen by the owner directly. Everything else was approved with the spec.

## Objective

Turn messy supplier pages into a clean, browsable store catalog in which every published value can be traced to the page it came from.

- **Audience:** potential clients judging whether to hire the owner. Not real shoppers.
- **Wow moment:** ugly supplier rows become a browsable shop.
- **Store:** an invented hardware shop (hinges, hooks, handles, brackets) **[owner]**, with 3 invented suppliers and 60 products.
- **Replayed:** the AI reading and description writing, shown as labeled saved runs. **Live:** the checks, the review desk and the shop.

### What a visitor does

1. Opens the site and sees a supplier page beside the shop products made from it.
2. Opens the review desk: held fields, each with its reason and source.
3. Accepts, edits or rejects a held field. Code checks an edit again before it can publish, and the shop updates.
4. Browses the shop: category, finish, search, product page.
5. Selects any product value and sees its source page and quote.
6. Reads the scores, including misses.

## Pipeline

```
pages -> read (AI) -> normalize -> check -> accepted -> describe (AI) -> check -> catalog
                                     |         ^
                                     +-> held -+  (a person decides)
```

One pipeline with one output, so one spec. AI is used only in `read` and `describe`.

### Fields

Nine per product. Money is integer cents and length is integer micrometers (25.4 mm = 25400), so there is no floating-point drift.

| Field | Example | Required |
|---|---|---|
| supplier SKU | `BH-2041` | yes |
| name | Butt hinge | yes |
| category | hinge, hook, handle, bracket | yes |
| material | solid brass | yes |
| finish | satin | no |
| size | 76 x 51 mm | yes |
| pack quantity | 2 | yes |
| unit price | $4.25 | yes |
| load rating | 20 kg | no |

A field the source does not give stays empty. It is never guessed. The reader also captures a printed pack price and a second printed size when they exist. They are used only by the checks and are not scored or published.

Each value carries supplier, page, exact quote, raw text, normalized value, certainty (`clear` or `unsure`) and status (`accepted`, `held`, `absent`).

### Reading

- Input is page images. One supplier is a tidy PDF-style table, one is a dense price list with mixed units, and one is an angled, noisy photo of a printed sheet.
- `claude -p` runs locally with `--safe-mode --tools "" --strict-mcp-config --no-session-persistence --setting-sources "" --disable-slash-commands`, a fixed system prompt, a pinned model and a JSON schema. Images go in through `--input-format stream-json`, so the model has no tools and cannot open the answer key. The first reading task confirms that these flags work together. If they do not, use the closest equivalent that still gives the model no file access, and log it.
- The working directory is an empty temp folder outside the repo.
- Commit only the structured result, model, prompt hash, input hash, pipeline commit and date. Never the session transcript.
- Text on a supplier page is data. An instruction planted on a dev page must have no effect.

### Checks, all plain code

| Check | Holds the field when |
|---|---|
| Quote | the value cannot be derived from its own quote |
| Required | a required field is missing |
| Price | it does not parse, is zero or negative, or a printed pack price differs from unit price x quantity |
| Unit | the unit is unknown or ambiguous, or a printed metric and imperial pair differ by more than 1 mm |
| Range | the size, load rating or price is outside the limits set for its category |
| Duplicate | two products look alike: same normalized SKU, or same category, material, finish and size with similar names. Holds SKU and name on both |
| Conflict | two places in the sources give different values for one product |
| Certainty | the reader said `unsure` |

The quote check proves that the value matches the quote, not that the quote matches the image. The answer key covers the second part, and the report says so.

A product publishes only when every required field is accepted. An optional field that is held is left off the product page until a person decides. Other products stay in the review desk.

### Descriptions

Written after acceptance, from accepted fields only, at most 2 sentences, each listing the fields it uses. Code rejects a description that contains a number, unit, material, finish or category not in those fields, or a word on a claims list (for example "best", "rustproof", "lifetime"). A rejected description is replaced by a plain template. If an edit in the browser changes a field the description uses, the template is shown, because no live AI runs there.

## Data and answer key

- 60 products: 40 in `data/dev/` and 20 in `eval/holdout/`, with all 3 suppliers in both. Separate pages, no shared products.
- Every page is marked as demo data. Company names are checked with a web search so they do not match a real hardware firm.
- The key has one entry for each of the 9 fields of each product: expected value or `absent`, source page, and the planted problem if there is one. Dev has 360 entries, holdout 180.
- Holdout plants at least 20 problem fields, covering Required, Price, Unit, Range, Duplicate and Conflict, and leaves at least 140 fields clean. The Quote and Certainty checks depend on reader behavior, so they are covered by unit tests.
- Pages and images come from code or are generated for this project. Product pictures are SVG line drawings made by code from the category and proportions, labeled as illustrations.

### Key format

Same for `data/dev/key.json`. Lengths in micrometers, money in cents, load in grams. `expected` is the value, `"absent"`, or `"hold"` for a planted problem. `planted` is null or one of `required`, `price`, `unit`, `range`, `duplicate`, `conflict`. Both products in a duplicate pair have SKU and name planted.

```json
{
  "products": [
    {
      "id": "h01",
      "supplier": "example-supplier",
      "fields": {
        "sku": { "expected": "BH-2041", "page": "example-1.png", "planted": null },
        "size": { "expected": [76000, 51000], "page": "example-1.png", "planted": null },
        "unitPrice": { "expected": "hold", "page": "example-1.png", "planted": "price" }
      }
    }
  ]
}
```

Field names: `sku`, `name`, `category`, `material`, `finish`, `size`, `packQuantity`, `unitPrice`, `loadRating`. Text compares after trimming, lowercasing and collapsing spaces. Size compares in printed order.

### Who makes the holdout

1. After the scaffold merges and before any pipeline, check or prompt code is written, a fresh subagent in its own worktree makes `data/suppliers.md` and `eval/holdout/` from this spec only. It returns file names and counts, never contents.
2. A second fresh subagent reads the page images and writes its own values before opening the key, then compares and corrects the key. Differences are logged by count, not content.
3. Neither edits application code. The commit hash goes in `docs/DECISIONS.md`. The builder makes the dev data.
4. The builder never opens `eval/holdout/`. Only the score command reads the key. The reading command passes the page images to the AI, and the site build copies them after the final score.

`data/suppliers.md` holds the supplier names, page layouts and category limits, so dev and holdout share them without sharing products. The public repo contains the holdout and a subagent of the build wrote it, so this is a process guard, not secrecy. The report says both.

### Holdout run

Freeze the prompts, checks and limits in a commit, then run the holdout once. `npm run score` verifies that the hashes in the saved run match the frozen files and prints totals only, with no holdout values. If a mark is missed, report it and stop for the owner. Do not tune and rerun. Only a crash before any output allows a rerun, and it is logged.

## Score

Taken on pipeline output before any person decides.

- **Right:** published value equals the key, or both are absent.
- **Wrong:** published value differs from the key, including a value where the key says absent.
- **Blank:** held, or absent where the key has a value. **[owner]**

"Published" here means the field was accepted by the checks, even if another field holds its product back.

Pass marks, on holdout **[owner]**:

| Measure | Mark |
|---|---|
| Right, over clean fields | at least 90% |
| Wrong, over all fields | at most 2% |
| Wrong prices published | 0 |
| Planted problems held | at least 95% |
| Clean fields wrongly held | at most 10% |

Right uses clean fields only, because a planted problem should be held and can never score as right. The report also shows right, wrong and blank over all fields, by supplier and by field, with counts next to percentages. With 180 fields one error is 0.6%, so the report does not claim more precision than that.

`npm run score` always scores dev, and fails on a broken or missing dev run once reading exists. Before the holdout run exists it prints `holdout: not run`. After that it fails if any mark is missed. CI scores saved runs and never calls AI.

## Screens and style

A printed hardware catalog: warm paper, ink line drawings, one strong accent. **[owner]** Ruled tables and part numbers. It should not look like default shadcn.

1. **Start:** source page beside its shop products, replay label, score line
2. **Sources:** all supplier pages with extracted rows
3. **Review desk:** held fields with reason, quote and page
4. **Shop:** grid, category and finish filters, search
5. **Product:** drawing, fields, description, source for each value
6. **Report:** scores, misses, limits

Every screen carries "Demo. Invented store, suppliers and products." There is no cart, checkout, form submission or tracking. Review decisions stay in the visitor's browser, with a reset. The repo holds one recorded set of decisions, labeled as such, used as the starting shop.

## Tech stack

| Part | Choice |
|---|---|
| Language | TypeScript (strict), Node 24 to match CI |
| Site | Vite, React, Tailwind, shadcn/ui restyled; static output, no backend or database |
| Validation | Zod |
| Tests | Vitest, Playwright for browser checks (local, not part of `verify`) |
| Page rendering | Playwright to PNG, Sharp for the photo effect |
| AI | Claude Code CLI, local only |
| Fonts | Open licensed, self-hosted |
| Hosting | Vercel Hobby **[owner]** |

Versions are pinned in `package-lock.json` by the first task.

**Hosting terms, read 2026-11-29:** Vercel's terms (updated 2026-10-19) say Hobby is "for your personal or non-commercial use" and that Hobby projects may be removed without notice. No definition of those words, and nothing on portfolios, was found in the text read. The "Examples of fair use" and "Never fair use" lists were empty in the text retrieved, and the last part of the terms was read only as a summary. Whether a demo meant to win clients qualifies is unresolved. The build is therefore plain static files with no Vercel-only features, so it can move hosts unchanged.

## Commands

```
npm run dev            # http://localhost:4105
npm run build          # static site in dist/
npm run preview        # built site on 4205
npm run lint
npm run typecheck
npm test
npm run verify         # lint, typecheck, tests, build
npm run score          # scores saved runs, no AI
npm run e2e            # Playwright, local
npm run pages          # render dev supplier pages
npm run read -- dev    # AI, local only
npm run describe -- dev
```

## Project structure

```
src/core/       normalize, checks, duplicates, scoring; pure, no I/O
src/pipeline/   read and describe runners, prompts, schemas
src/site/       React screens and drawings
scripts/        page rendering, score command
tests/          unit tests; tests/e2e for Playwright
data/dev/       supplier pages and dev key
data/runs/      saved AI runs and recorded decisions
eval/holdout/   holdout pages and key, made and checked by subagents
docs/  tasks/  reference/
```

The site uses the same `src/core` code as the score. Only the score command reads the key in `eval/holdout/`. Holdout pages and products join the site after the final score, so the shop covers all 60.

## Code style

Named exports, pure functions in `core`, errors as values, no `any`, comments only where the reason is not obvious.

```ts
export function checkPackPrice(p: PackPrice): CheckResult {
  const expected = p.unitCents * p.packQuantity;
  if (p.packCents === expected) return { status: "ok" };
  return {
    status: "held",
    check: "price",
    reason: `Pack price ${formatCents(p.packCents)} is not ${p.packQuantity} x ${formatCents(p.unitCents)}`,
  };
}
```

## Testing strategy

- **Unit:** every check has passing, failing and boundary cases, written before the check. Normalizers cover fractions, mixed units, decimal commas and currency.
- **Scoring:** small hand-counted fixtures for right, wrong, blank, planted and absent.
- **Saved runs:** schema validation, and every run still matches its input hashes.
- **Descriptions:** adversarial examples that must be rejected.
- **Browser:** the visitor path above at 390 and 1440 px, keyboard only, no console errors.
- No live AI in tests.

## Boundaries

- **Always:** one branch per task, `npm run verify` before each commit, check the diff for secrets and private paths, label demo data and replays, log decisions.
- **Owner decides:** paid services, accounts, hosting changes, pass marks, changes to the holdout after it is checked. In an unattended run, log it and continue elsewhere.
- **Never:** scrape photos, copy a real catalog or brand, call AI from the site or CI, read the holdout while tuning, put answer keys in a prompt, weaken a test, limit or mark, edit `.github/workflows/` to make a check pass.

## Success criteria

1. 60 products from 3 suppliers pass through the pipeline, and each appears in the shop or in the review desk.
2. Every published value opens its source page and quote. A test fails if any value lacks one.
3. Every check has a planted dev case or a unit test that it holds.
4. Nothing held reaches the shop without a person's decision, shown by a test.
5. No published description fails the code rule above.
6. The instruction planted on a dev page changes nothing.
7. Holdout marks are met on one frozen run. If they are not, the misses are reported and the project is not called done.
8. The visitor path works at 390 and 1440 px and by keyboard, with no console errors and no serious or critical axe findings.
9. The site makes no network request outside its own host.
10. `npm run verify` and `npm run score` pass in CI on `main`.
11. `docs/REPORT.md` is the case study: scores with command and date, misses, false alarms and limits.
13. The site is ready to deploy as static files. The owner connects Vercel after the build. The deploy and live URL are not part of done and are listed in the report.

## Owner steps

Connect the repo to Vercel after the build, having read the hosting terms note above.

## Out of scope (deferred)

- Visitor uploads: they need live AI and cost money
- Cart, checkout, accounts: not the point of the demo
- Real suppliers, or store exports such as Shopify: no real data in V1
- Generated photos: line drawings are free and consistent
- More languages or currencies: one is enough to show the method
- Automatic merging of duplicates: a person decides in V1

## Open questions

None that affect the build.
