# Catalog Factory

Turns messy supplier files into a clean store catalog.

**Status:** in development. Built and scored on the development pages; the unseen pages are not scored yet.

## Problem
Supplier PDFs and photos are inconsistent, so building a catalog takes days.

## Solution
Extract product records with a source for every field, check them in code, and publish a browsable shop.

## Tech stack

| Part | Choice |
|---|---|
| Site | Vite, React, TypeScript, Tailwind, static output |
| Checks | Plain TypeScript, Zod |
| Tests | Vitest, Playwright |
| AI | Claude Code CLI, local only, saved runs replayed |

## Commands

Node 24 or newer. `npm ci`, then `npx playwright install chromium` once for page rendering and browser checks (`npm ci` does not fetch browsers).

`npm run dev` (port 4105), `npm run verify` (lint, typecheck, tests, build), `npm run score` (scores saved runs, no AI), `npm run e2e` (browser checks, local). AI steps run only on this machine through Claude Code: `npm run read -- dev`, `npm run describe -- dev`.

## Versioning policy
[Semantic Versioning](https://semver.org/), with changes in [CHANGELOG.md](CHANGELOG.md).

## Project Guidelines for AI Contributors
Follow [AGENTS.md](AGENTS.md). Scope and architecture limits are in [docs/BRIEF.md](docs/BRIEF.md). Primary goal: Ugly supplier rows become a browsable shop.
