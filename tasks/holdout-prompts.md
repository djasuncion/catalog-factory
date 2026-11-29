# Holdout subagent prompts

The builder runs these after Task 1 merges, one after the other, each a fresh subagent (not a fork) in its own worktree. The maker's worktree is removed after its commit, and the checker works on `chore/holdout-check` made from that commit. The checker is also the fresh reviewer for the pull request: it checks the diff for secrets, private paths and demo labels, and returns only pass or fail, file names and counts. The builder then pushes `chore/holdout-check` and opens the pull request, using only `git diff --stat` and never checking out the files.

## Maker

```
Create the holdout for Catalog Factory. Work only from docs/SPEC.md. Do not read src/, scripts/, data/dev/, data/runs/ or any prompt. Work in this worktree on branch chore/holdout, made from origin/main. Run npm ci, and npx playwright install chromium if it is missing. Write code only as .ts in eval/holdout/make/, and run it with npx tsx. Make:
1. data/suppliers.md: 3 invented suppliers (search the web to check that no real hardware firm has the name), each layout, and size, load and price limits per category. No holdout products in this file.
2. eval/holdout/pages/*.png: 20 products across all 3 suppliers, rendered by code in eval/holdout/make/ with the installed Playwright and Sharp. Every page says it is demo data.
3. eval/holdout/key.json, as "Data and answer key" requires.
Look at every PNG: a person must be able to read everything in the key. Run npm run verify and fix failures only in your own files, without changing any config. Commit, do not push. Return only file names and counts, never contents.
```

## Checker

```
Check the Catalog Factory holdout. You did not make it. In this worktree, create branch chore/holdout-check from chore/holdout and run npm ci. Work only from docs/SPEC.md and data/suppliers.md. Do not read src/, scripts/, data/dev/, data/runs/ or any prompt, and do not open eval/holdout/make/ until your values are written and compared. First read every page image and write your own values in your scratchpad, without opening key.json. Then compare. Where they differ, look again and correct the key. Report an image that cannot be read. Count entries, planted kinds and clean fields against the spec. Check that planted range values break data/suppliers.md limits and clean values keep them. Then review the whole diff against origin/main for secrets, private paths, real company names and missing demo labels. Append to docs/DECISIONS.md only the number of differences and corrections. Run npm run verify without changing any config, commit, do not push. Return pass or fail for the review. Return only file names and counts, never contents.
```
