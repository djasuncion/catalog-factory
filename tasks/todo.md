# Tasks: Catalog Factory V1

Plan: `tasks/plan.md`. Each task is one branch and one pull request, with `npm run verify` passing and a fresh reviewer before merge. Split a task that grows past about 5 hand-written files. Builder searches and reads exclude `eval/holdout/`.

## Phase 1: Foundation

### Task 1: Scaffold

`package.json`, lockfile, Vite, React, TypeScript, Vitest, Playwright, Sharp. No prompts, checks or pipeline code. Depends on: none.

- [x] `npm run verify` passes on a one-line page with one test
- [x] `npm run score` prints `dev: not run` and `holdout: not run`, exits 0
- [x] TypeScript scripts run with `tsx`, and the local Chromium install command is in the README (`npm ci` does not fetch browsers)
- [x] Lint and typecheck already cover `scripts/` and `eval/holdout/make/`, and pass while that folder is missing, so the holdout subagents never need to touch config
- [x] Pull request includes spec and plan, CI passes

### Checkpoint: holdout

- [x] Two fresh subagents ran in turn as described in the spec, using `tasks/holdout-prompts.md`
- [x] Pull request merged without the builder opening the files, commit hash in `docs/DECISIONS.md`

### Task 2: Schemas and key loader

`src/core/schema.ts`, `src/core/key.ts`. Depends on: checkpoint.

- [x] Valid fixtures parse, malformed ones fail with a clear error
- [x] Verify: `npm test`

### Task 3: Dev pages

`scripts/pages/`, `data/dev/`, using the layouts in `data/suppliers.md`, without opening `eval/holdout/`. Depends on: 2.

- [x] 40 products, 360 key entries, every planted kind, one planted instruction
- [x] Every page is legible and marked demo data
- [x] Verify: `npm run pages`, then look at each image

### Task 4: Reader

`src/pipeline/read.ts`, its prompt, `scripts/read.ts`. Depends on: 3.

- [x] Isolation flags confirmed together on one page, model has no tools
- [x] Runs from an empty temp folder, saves only the fields the spec allows
- [x] Verify: one live page, then `npm test` on the saved run

### Checkpoint: reader

- [x] Isolation proven. If not, log and stop

## Phase 2: Checks and score

### Task 5: Normalizers

`src/core/normalize.ts`. Depends on: 2.

- [x] Fractions, mixed units, decimal commas and currency covered
- [x] Ambiguous input returns an error value, never a guess
- [x] Verify: `npm test`

### Task 6: Field checks

Quote, Required, Price, Unit, Range, Certainty in `src/core/checks.ts`. Depends on: 5.

- [x] Pass, fail and boundary tests for each, written first
- [x] Every hold has a plain reason
- [x] Verify: `npm test`

### Task 7: Cross-product checks

Duplicate and Conflict. Depends on: 6.

- [x] Duplicate pairs held on SKU and name, conflicts held
- [x] Near-miss pairs (one size apart) not held
- [x] Verify: `npm test`

### Task 8: Pipeline result

Accepted, held and absent fields, publish rule, decisions. Depends on: 6, 7.

- [x] A held field reaches the catalog only with a decision
- [x] Every published value has page and quote, or the test fails
- [x] Verify: `npm test`

### Task 9: Score

`src/core/scoring.ts`, `scripts/score.ts`. Depends on: 8.

- [x] Hand-counted fixtures match
- [x] Holdout not run, pass, fail and hash mismatch work, totals only
- [x] Verify: `npm test`, `npm run score`

### Task 10: Dev run and tuning

Dev only. Depends on: 4, 9.

- [x] All dev pages read, run committed, changes logged in `docs/DECISIONS.md`
- [x] The planted instruction changed nothing
- [x] Verify: `npm run score`

### Checkpoint: dev

- [x] Dev scores logged by supplier and field

## Phase 3: Descriptions and site

### Task 11: Descriptions

Writer, code rule, template. Depends on: 10.

- [x] Adversarial descriptions rejected
- [x] Every publishable dev product has a description that passes, or the template
- [x] Verify: `npm test`, `npm run describe -- dev`

### Task 12: Site data and shell

Data script, theme, fonts, demo label, navigation. Depends on: 8.

- [x] Warm paper, ink, one accent, not default shadcn
- [x] Local fonts, no outside requests, demo label on every screen
- [x] Verify: real browser at 390 and 1440 px

### Task 13: Drawings

SVG line drawings from category and proportions. Depends on: 12.

- [x] All 4 categories tested at smallest and largest sizes (circle positions in frame, no invalid path numbers; shapes checked by eye), labeled illustrations
- [x] Verify: unit tests, real browser

### Task 14: Shop, product and source viewer

Split into two branches if needed. Depends on: 11, 13.

- [x] Every value opens its page and quote
- [x] Search and the finish filter are tested by keyboard at both widths; the category filter is a native select, set directly by the test
- [x] Verify: `npm run e2e`

### Task 15: Review desk

Accept, edit, reject, reset. Depends on: 14.

- [x] Decisions persist in the browser, reset works, shop updates
- [x] An invalid edit is refused by the same checks
- [x] Verify: `npm run e2e`

### Task 16: Start and Sources

Depends on: 14.

- [x] First view shows the supplier page with its products at both widths: beside them at 1440 px, above them at 390 px
- [x] Replay label shows model and run date
- [x] Verify: `npm run e2e`, real browser

### Task 17: Report screen and access pass

Depends on: 15, 16.

- [x] Numbers come from score output, none typed by hand
- [x] No serious or critical axe findings, console errors or outside requests
- [x] Verify: `npm run e2e`

### Checkpoint: site

- [x] Full visitor path works in a real browser

## Phase 4: Final score and publish

### Task 18: Freeze and holdout run

Freeze merges first, then one run. Depends on: 17.

- [x] Freeze file merged before the run
- [x] Gate review follow-ups: freeze.json must list a fixed set of paths (prompts, schemas, runner, checks, limits); pass --untracked-files=normal; the retry error tells to commit the attempt marker, which is committed right after any attempt; handle child stdin errors
- [x] Run executed once, committed unchanged
- [x] Verify: `npm run score` passes. If not, leave the pull request open and report

### Task 19: Full shop

Holdout products, recorded decisions, descriptions. Depends on: 18.

- [x] All 60 products are in the shop or the review desk
- [x] Duplicate and Conflict run on each set separately, so joining the sets changes no result
- [x] Holdout score output unchanged
- [x] Verify: `npm run e2e`, `npm run score`

### Task 20: Case study

`docs/REPORT.md`, README, changelog. Depends on: 19.

- [x] Every score and check result has a command and date; product counts come from a one-off script, as the report says
- [x] Misses, false alarms, the quote-check limit and the public holdout are stated

### Checkpoint: done

- [x] All 13 success criteria in `docs/SPEC.md` have evidence
