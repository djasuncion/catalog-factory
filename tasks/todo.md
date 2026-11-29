# Tasks: Catalog Factory V1

Plan: `tasks/plan.md`. Each task is one branch and one pull request, with `npm run verify` passing and a fresh reviewer before merge. Split a task that grows past about 5 hand-written files. Builder searches and reads exclude `eval/holdout/`.

## Phase 1: Foundation

### Task 1: Scaffold

`package.json`, lockfile, Vite, React, TypeScript, Vitest, Playwright, Sharp. No prompts, checks or pipeline code. Depends on: none.

- [ ] `npm run verify` passes on a one-line page with one test
- [ ] `npm run score` prints `dev: not run` and `holdout: not run`, exits 0
- [ ] TypeScript scripts run with `tsx`, and the local Chromium install command is in the README (`npm ci` does not fetch browsers)
- [ ] Lint and typecheck already cover `scripts/` and `eval/holdout/make/`, and pass while that folder is missing, so the holdout subagents never need to touch config
- [ ] Pull request includes spec and plan, CI passes

### Checkpoint: holdout

- [ ] Two fresh subagents ran in turn as described in the spec, using `tasks/holdout-prompts.md`
- [ ] Pull request merged without the builder opening the files, commit hash in `docs/DECISIONS.md`

### Task 2: Schemas and key loader

`src/core/schema.ts`, `src/core/key.ts`. Depends on: checkpoint.

- [ ] Valid fixtures parse, malformed ones fail with a clear error
- [ ] Verify: `npm test`

### Task 3: Dev pages

`scripts/pages/`, `data/dev/`, using the layouts in `data/suppliers.md`, without opening `eval/holdout/`. Depends on: 2.

- [ ] 40 products, 360 key entries, every planted kind, one planted instruction
- [ ] Every page is legible and marked demo data
- [ ] Verify: `npm run pages`, then look at each image

### Task 4: Reader

`src/pipeline/read.ts`, its prompt, `scripts/read.ts`. Depends on: 3.

- [ ] Isolation flags confirmed together on one page, model has no tools
- [ ] Runs from an empty temp folder, saves only the fields the spec allows
- [ ] Verify: one live page, then `npm test` on the saved run

### Checkpoint: reader

- [ ] Isolation proven. If not, log and stop

## Phase 2: Checks and score

### Task 5: Normalizers

`src/core/normalize.ts`. Depends on: 2.

- [ ] Fractions, mixed units, decimal commas and currency covered
- [ ] Ambiguous input returns an error value, never a guess
- [ ] Verify: `npm test`

### Task 6: Field checks

Quote, Required, Price, Unit, Range, Certainty in `src/core/checks.ts`. Depends on: 5.

- [ ] Pass, fail and boundary tests for each, written first
- [ ] Every hold has a plain reason
- [ ] Verify: `npm test`

### Task 7: Cross-product checks

Duplicate and Conflict. Depends on: 6.

- [ ] Duplicate pairs held on SKU and name, conflicts held
- [ ] Near-miss pairs (one size apart) not held
- [ ] Verify: `npm test`

### Task 8: Pipeline result

Accepted, held and absent fields, publish rule, decisions. Depends on: 6, 7.

- [ ] A held field reaches the catalog only with a decision
- [ ] Every published value has page and quote, or the test fails
- [ ] Verify: `npm test`

### Task 9: Score

`src/core/scoring.ts`, `scripts/score.ts`. Depends on: 8.

- [ ] Hand-counted fixtures match
- [ ] Holdout not run, pass, fail and hash mismatch work, totals only
- [ ] Verify: `npm test`, `npm run score`

### Task 10: Dev run and tuning

Dev only. Depends on: 4, 9.

- [ ] All dev pages read, run committed, changes logged in `docs/DECISIONS.md`
- [ ] The planted instruction changed nothing
- [ ] Verify: `npm run score`

### Checkpoint: dev

- [ ] Dev scores logged by supplier and field

## Phase 3: Descriptions and site

### Task 11: Descriptions

Writer, code rule, template. Depends on: 10.

- [ ] Adversarial descriptions rejected
- [ ] Every publishable dev product has a description that passes, or the template
- [ ] Verify: `npm test`, `npm run describe -- dev`

### Task 12: Site data and shell

Data script, theme, fonts, demo label, navigation. Depends on: 8.

- [ ] Warm paper, ink, one accent, not default shadcn
- [ ] Local fonts, no outside requests, demo label on every screen
- [ ] Verify: real browser at 390 and 1440 px

### Task 13: Drawings

SVG line drawings from category and proportions. Depends on: 12.

- [ ] All 4 categories draw correctly at smallest and largest sizes, labeled illustrations
- [ ] Verify: unit tests, real browser

### Task 14: Shop, product and source viewer

Split into two branches if needed. Depends on: 11, 13.

- [ ] Every value opens its page and quote
- [ ] Filters and search work by keyboard at 390 px
- [ ] Verify: `npm run e2e`

### Task 15: Review desk

Accept, edit, reject, reset. Depends on: 14.

- [ ] Decisions persist in the browser, reset works, shop updates
- [ ] An invalid edit is refused by the same checks
- [ ] Verify: `npm run e2e`

### Task 16: Start and Sources

Depends on: 14.

- [ ] First view puts a page beside its products at both widths
- [ ] Replay label shows model and run date
- [ ] Verify: `npm run e2e`, real browser

### Task 17: Report screen and access pass

Depends on: 15, 16.

- [ ] Numbers come from score output, none typed by hand
- [ ] No serious or critical axe findings, console errors or outside requests
- [ ] Verify: `npm run e2e`

### Checkpoint: site

- [ ] Full visitor path works in a real browser

## Phase 4: Final score and publish

### Task 18: Freeze and holdout run

Freeze merges first, then one run. Depends on: 17.

- [ ] Freeze file merged before the run
- [ ] Gate review follow-ups: freeze.json must list a fixed set of paths (prompts, schemas, runner, checks, limits); pass --untracked-files=normal; the retry error tells to commit the attempt marker, which is committed right after any attempt; handle child stdin errors
- [ ] Run executed once, committed unchanged
- [ ] Verify: `npm run score` passes. If not, leave the pull request open and report

### Task 19: Full shop

Holdout products, recorded decisions, descriptions. Depends on: 18.

- [ ] All 60 products are in the shop or the review desk
- [ ] Duplicate and Conflict run on each set separately, so joining the sets changes no result
- [ ] Holdout score output unchanged
- [ ] Verify: `npm run e2e`, `npm run score`

### Task 20: Case study

`docs/REPORT.md`, README, changelog. Depends on: 19.

- [ ] Every number has a command and date
- [ ] Misses, false alarms, the quote-check limit and the public holdout are stated

### Checkpoint: done

- [ ] All 13 success criteria in `docs/SPEC.md` have evidence
