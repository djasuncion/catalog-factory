import devDescribe from "../../data/runs/dev/describe.json";
import devRead from "../../data/runs/dev/read.json";
import holdoutDescribe from "../../data/runs/holdout/describe.json";
import holdoutRead from "../../data/runs/holdout/read.json";
import recorded from "../../data/runs/decisions.json";
import type { Decision } from "../core/pipeline";
import type { DescribeRun } from "../pipeline/describe";
import type { ReadRun } from "../pipeline/run";

// Saved AI runs, replayed. Tests validate these files, so the browser does not parse them again.
// Page images only: no answer key is ever imported into the site.
// The unseen pages joined the shop after their one scored run.
export const SETS = [
  { read: devRead as ReadRun, describe: devDescribe as DescribeRun },
  { read: holdoutRead as ReadRun, describe: holdoutDescribe as DescribeRun },
];

const images = import.meta.glob<string>(["../../data/dev/pages/*.png", "../../eval/holdout/pages/*.png"], {
  eager: true,
  query: "?url",
  import: "default",
});
const urls = new Map(Object.entries(images).map(([path, url]) => [path.split("/").pop()!, url]));

export const pageUrl = (file: string) => urls.get(file) ?? "";
export const PAGE_FILES = SETS.flatMap((s) => s.read.pages.map((p) => p.file));

export const RECORDED = recorded as { note: string; date: string; decisions: Decision[] };

export const SUPPLIERS: Record<string, string> = {
  quillmarsh: "Quillmarsh Fittings",
  tobrun: "Tobrun Metalworks",
  ossenby: "Ossenby Supply",
};
export const SHOP_NAME = "Fennick Hardware";
