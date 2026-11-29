import { readFileSync, writeFileSync } from "node:fs";
import { FREEZE_FILE, REQUIRED_FROZEN, freezeSchema, hashSource } from "../src/pipeline/holdoutGate";
import { readPromptHash } from "../src/pipeline/run";

// Run once, commit the result and merge it before the holdout is read.
const files = Object.fromEntries(REQUIRED_FROZEN.map((file) => [file, hashSource(readFileSync(file, "utf8"))]));
const freeze = freezeSchema.parse({ readPromptHash: readPromptHash(), files });
writeFileSync(FREEZE_FILE, `${JSON.stringify(freeze, null, 2)}\n`, { flag: "wx" });
console.log(`${FREEZE_FILE}: ${REQUIRED_FROZEN.length} files frozen`);
