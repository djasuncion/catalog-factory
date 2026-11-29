# Catalog Factory: brief

Input for `/spec`. Demand and competitors have not been researched.

## Wow moment
Ugly supplier rows become a browsable shop.

## V1
- One invented store, 3 invented suppliers, about 60 products.
- Every field keeps its source page.
- Plain code checks prices, units, missing fields and likely duplicates.
- Conflicts and low-certainty fields wait for a person.
- Descriptions use only facts in the source.
- The finished shop is live; the AI reading step is replayed.

## Score
Answer key for every field: right, wrong, left blank.

## Limits
- Own or generated images only, no scraped supplier photos.

## Cost
$0 beyond the existing Claude plan and PC. Nothing runs unless it is started.

## Finished means
Working demo, case study (`docs/REPORT.md`) with scores and misses.

## To decide in the spec
- Tech stack, and where the public demo is hosted (check that the host's terms allow portfolio use)
- Pass marks for the score
- Who creates `eval/holdout/`, so the builder does not tune on it
- Visual style
