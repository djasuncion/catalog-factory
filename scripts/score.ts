import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { toSaved } from "../src/pipeline/savedScores";
import { report, scoreSet } from "../src/pipeline/scoreSet";

const SAVED = "data/runs/scores.json";
const results = (["dev", "holdout"] as const).map((set) => scoreSet(".", set));
let failed = false;
for (const result of results) {
  console.log(report(result));
  if (result.status === "broken" || (result.set === "holdout" && result.status === "scored" && !result.passed)) failed = true;
}

// The report screen shows this file, so it must match what was just computed.
const text = `${JSON.stringify(toSaved(results), null, 2)}\n`;
if (process.argv.includes("--save")) {
  writeFileSync(SAVED, text);
  console.log(`saved ${SAVED}`);
} else if (!existsSync(SAVED) || readFileSync(SAVED, "utf8").replace(/\r\n/g, "\n") !== text) {
  console.log(`${SAVED} is out of date. Run npm run score -- --save`);
  failed = true;
}
process.exit(failed ? 1 : 0);
