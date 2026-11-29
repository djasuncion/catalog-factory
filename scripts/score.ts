import { scoreSet, report } from "../src/pipeline/scoreSet";

let failed = false;
for (const set of ["dev", "holdout"] as const) {
  const result = scoreSet(".", set);
  console.log(report(result));
  if (result.status === "broken" || (set === "holdout" && result.status === "scored" && !result.passed)) failed = true;
}
process.exit(failed ? 1 : 0);
