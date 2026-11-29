# Decisions

One line each, newest last: `YYYY-MM-DD: decision. Why.`
2026-11-29: Owner approved SPEC.md, including Right scored over clean fields, and the stack.
2026-11-29: Scaffold pull request comes before the holdout (owner said go). The first pull request must add verify and score.
2026-11-29: Holdout made and checked by subagents, hosting and plan approval settled, per the updated shared rules, which win over the spec. The key format moved into the spec because the maker works from the spec only.
2026-11-29: Build started through the coordinator, as the shared rules allow. TypeScript pinned to 6.0 because typescript-eslint does not support 7 yet.
2026-11-29: Holdout check by a second reader: 0 differences, 0 corrections.
2026-11-29: Holdout merged as d07fa1a before any pipeline, check or prompt code. The builder has seen only file names, sizes and counts. Supplier names still need a person to check trademarks.
2026-11-29: Dev pages are generated with their own layout code, using data/suppliers.md for names and limits, so nothing is copied from eval/holdout/make/.
2026-11-29: Product reader pinned to claude-sonnet-5-5.
2026-11-29: All the spec's isolation flags work together with image input and a JSON schema. The schema adds one tool, StructuredOutput, which only returns the answer.
2026-11-29: Added --setting-sources "" and --disable-slash-commands. With safe mode alone, user settings still gave the model a server-side advisor. The runner now fails on any other tool, any server tool block, or any second model. A canary file test did not leak.
2026-11-29: Review fixes: the holdout needs a committed freeze file with matching hashes and a clean tree, and an attempt marker is written before the first call so it cannot be read twice.
2026-11-29: Second review of the holdout gate found no serious issue. Its minor points are listed under Task 18.
2026-11-29: A person's edit is parsed and range checked again, and an edited SKU may not collide. Pack price consistency is not required of an edit, since the printed pack price may be the wrong number.
2026-11-29: Similar names means at least half of the words are shared.
2026-11-29: Replaces the earlier edit rule: an edit that disagrees with a printed pack price or second size needs the person to confirm it.
2026-11-29: One SKU under similar names is one product listed twice, so differing values are held as conflicts. Sizes within 1 mm count as the same for duplicates. Different hardware that shares half its name words is still held, because a person deciding is the safe side.
2026-11-29: Score fixes from review. A holdout run records the freeze it was read under, the freeze must list every file that decides reading, publishing or counting, the key must have the shape the spec requires, and a row only matches a key product by SKU, name or most given values. A missing dev run fails the score from the pull request that adds the run.
2026-11-29: Dev run, `npm run read -- dev` then `npm run score`: 340/340 clean right, 0/360 wrong, 0 wrong prices, 20/20 planted held, 0/340 clean held. Nothing was tuned. The builder wrote both the dev pages and the checks, so this does not predict the holdout.
2026-11-29: `npm run describe -- dev`: 26 publishable products, 26 descriptions pass the rule. One call for the whole set. The rule checks numbers, units, materials, finishes, categories and a claims list, so it cannot catch every invented fact.
2026-11-29: The description rule is now an allowlist, because two reviews showed that banned-word lists miss claims such as standards, origins and other materials. A sentence may use plain connecting words and the words of its listed values; sizes, loads and prices must appear exactly as stored. This is stricter than the rule in the spec. Spelled dollars are now rejected.
2026-11-29: Price and load may appear only as "unit price is X" and "load rating is X". Reviews showed other phrasings could give them to the pack or the piece. Every saved dev description already fits.
2026-11-29: A description must now match fixed sentence shapes built from its listed values. Five reviews each found free-text wording that stated something unsupported. This is stricter than the spec's rule. The cost is that AI descriptions add little over the template. The prompt asks for the shapes.
2026-11-29: Tasks 12 to 17 ship as one pull request, to save usage. They share one store and test file, so splitting them would add reviews without making any safer.
2026-11-29: No shadcn/ui components. Native buttons, inputs, selects and the dialog element styled with Tailwind cover every control, with built-in keyboard support. This differs from the stack in the spec.
2026-11-29: The site imports the saved runs directly instead of a generated data file, so it cannot go stale. It imports no answer key. Report numbers come from data/runs/scores.json, which `npm run score` fails on if it differs from what it computes.
2026-11-29: Before the holdout run, `npm run score` checks that the holdout key parses, has the required counts and names existing pages, and reports only pass or fail. It passed. Without this, a format mistake would only show after the single read, when the format is frozen.
2026-11-29: Rules frozen in data/freeze.json before the holdout run: reader prompt hash and the files that decide reading, publishing and scoring.
2026-11-29: Holdout read once under the freeze, `npm run read -- holdout`, then `npm run score -- --save`: 155/155 clean right, 0/180 wrong, 0 wrong prices, 25/25 planted held, 0/155 clean held. All marks met. No rerun. The pages are synthetic and use the same three layouts as dev, and a subagent of this build wrote them, so this does not predict real supplier files.
2026-11-29: `npm run describe -- holdout`: 4 publishable products, 4 descriptions pass. Holdout pages and the saved run joined the site after the final score. With all 60: 32 in the shop and 31 waiting, 3 of them both.
2026-11-29: Dev checkpoint, `npm run score`, right/wrong/blank by supplier: Quillmarsh 121/0/5, Tobrun 113/0/4, Ossenby 106/0/11. By field (right of 40): SKU 36, name 36, category 40, material 39, finish 40, size 36, pack quantity 39, unit price 36, load rating 38. The rest are blank, none wrong.
