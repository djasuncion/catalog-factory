# Implementation Plan: Catalog Factory V1

Source spec: `docs/SPEC.md`. Task details: `tasks/todo.md`.

## Order

```
1 scaffold -> holdout subagents -> 2 schemas -> 3 dev pages -> 4 reader
   -> 5-8 normalize, checks, pipeline -> 9 score -> 10 dev run and tuning
   -> 11 descriptions -> 12-17 site -> 18 holdout -> 19 full shop -> 20 report
```

The reader comes early because its CLI flags and photo accuracy are the main unknowns. Site tasks use dev data.

## Decisions

- **One checks function** shared by score and site, so a browser edit meets the same rules.
- **Saved runs are inputs**, with hashes. The site and score never call AI.
- **Holdout score has three states:** not run, pass, fail. A hash mismatch is a fail.
- **The reader takes a folder of images** and nothing else. It never opens a key.
- **The freeze is a committed file** of hashes for prompts, schemas, checks, limits and model name.
- **Site data is built by a script** from saved runs. It excludes holdout until Task 19.

## Risks

| Risk | Mitigation |
|---|---|
| CLI flags do not combine, or images are refused with no tools | Tested first in Task 4. A fallback must still give no file access, otherwise log and stop |
| Photo supplier reads badly | Measured in Task 10 on dev. Holding unsure fields is intended |
| Dev tuning does not carry over | One frozen holdout run, misses reported |
| A missed holdout mark fails `score`, so that pull request cannot merge | Intended. Leave it open, finish work that does not depend on it, write the report |
| Duplicate check holds similar hardware | Sizes must match, tested with near-miss pairs |
| Shared usage limit | One AI call per page, at most 2 subagents |

## Owner steps

1. Paste `docs/RUN_PROMPT.md` to start.
2. After the build: connect Vercel, having read the hosting terms note in the spec.
