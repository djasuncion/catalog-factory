# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Project folders, rules and brief.
- Approved V1 spec in `docs/SPEC.md`.
- Plan, task list and holdout subagent prompts in `tasks/`.
- Project scaffold with `verify` and `score`.
- Schemas and answer key loader.
- Dev supplier pages and answer key.
- Isolated AI page reader (`npm run read`).
- Normalizers for money, size, load, quantity and text.
- Per-field checks and category limits.
- Duplicate and conflict checks.
- Publish rule and review decisions.
- `npm run score` scores saved runs against the answer keys.
- First saved dev run, checked by tests.
- Product descriptions with a code rule, a template fallback and a saved dev run.
- The catalog site: start, sources, review desk, shop, product and report screens, with line drawings and browser tests (`npm run e2e`).
- Frozen reading, checking and scoring rules for the one holdout run.
- The one holdout run and its score: all pass marks met.
- All 60 products in the shop or the review desk.
- Clearer duplicate review, shop counts, full-size page links and a table scroll hint, after a visual review.
- Case study.
