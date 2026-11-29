import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { App, DEMO_LABEL } from "../src/site/App";

test("the page is labeled as a demo", () => {
  expect(renderToString(<App />)).toContain(DEMO_LABEL);
});
