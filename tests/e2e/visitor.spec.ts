import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page, expect, test as base } from "@playwright/test";

// Every test also fails on a console error or a request to another host.
const test = base.extend<{ clean: void }>({
  clean: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" || m.type() === "warning") problems.push(m.text());
      });
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("request", (r) => {
        if (!r.url().startsWith(baseURL!) && !r.url().startsWith("data:")) problems.push(`outside request: ${r.url()}`);
      });
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

// Reaches a control with the Tab key alone, then activates it.
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  for (let i = 0; i < 400; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Not reachable by keyboard");
}
async function activate(page: Page, target: Locator) {
  await tabTo(page, target);
  await page.keyboard.press("Enter");
}

const shopCount = async (page: Page) => {
  const text = await page.getByRole("status").filter({ hasText: "products" }).innerText();
  return Number(/of (\d+) products/.exec(text)![1]);
};

test("the start screen shows a supplier page beside its products", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Demo. Invented store, suppliers and products.").first()).toBeVisible();
  await expect(page.getByRole("img", { name: /photographed at an angle/ })).toBeVisible();
  // First view: the supplier page and the top of its first product, with no scrolling.
  await expect(page.getByRole("img", { name: /photographed at an angle/ })).toBeInViewport();
  await expect(page.getByRole("region", { name: "The shop gets this" }).getByRole("listitem").first()).toBeInViewport();
  await expect(page.getByText(/Pages were read by claude-/)).toBeVisible();
});

test("a keyboard visitor decides a held field and the shop updates", async ({ page }) => {
  await page.goto("/#/shop");
  const before = await shopCount(page);

  await activate(page, page.getByRole("navigation").getByRole("link", { name: "Review desk" }));
  await expect(page.getByRole("heading", { level: 1, name: "Review desk" })).toBeVisible();

  // The Gallows bracket is held only for its price, so accepting it publishes the product.
  await activate(page, page.getByRole("button", { name: /^Accept .*Unit price of Gallows bracket$/ }));
  await expect(page.getByRole("status")).toContainText("Accepted");
  await expect(page.getByRole("status")).toBeFocused();

  await activate(page, page.getByRole("navigation").getByRole("link", { name: "Shop", exact: true }));
  expect(await shopCount(page)).toBe(before + 1);

  await activate(page, page.getByRole("navigation").getByRole("link", { name: "Review desk" }));
  await activate(page, page.getByRole("button", { name: /Reset my 1 decisions/ }));
  await activate(page, page.getByRole("navigation").getByRole("link", { name: "Shop", exact: true }));
  expect(await shopCount(page)).toBe(before);
});

test("a bad edit is refused, a good one is saved and kept after a reload", async ({ page }) => {
  await page.goto("/#/review");
  await page.getByRole("button", { name: /^Edit ?, Unit price of Flush pull$/ }).click();
  const input = page.getByLabel("New value, written as on a price list");
  await input.fill("cheap");
  await page.getByRole("button", { name: "Check and save" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not a price" })).toBeVisible();
  await input.fill("$7.40");
  await page.getByRole("button", { name: "Check and save" }).click();
  await expect(page.getByRole("status")).toContainText("Saved your edit");
  await page.reload();
  await expect(page.getByRole("button", { name: /Reset my 1 decisions/ })).toBeEnabled();
});

test("search, filters and a product value's source work by keyboard", async ({ page }) => {
  await page.goto("/#/shop");
  const search = page.getByLabel("Search");
  await tabTo(page, search);
  // The utility hook has no material, so it is not published and cannot be found.
  await page.keyboard.type("utility hook");
  await expect(page.getByRole("status").filter({ hasText: "products" })).toContainText("0 of");
  await search.fill("");
  const finish = page.getByLabel("Finish");
  await tabTo(page, finish);
  await page.keyboard.type("black");
  await expect(finish).toHaveValue("black");
  const cards = page.getByRole("main").getByRole("article");
  await expect(cards.first()).toContainText("black");
  for (const text of await cards.allInnerTexts()) expect(text).toContain(", black");
  await finish.selectOption("");
  await search.fill("hinge");
  await page.getByLabel("Category").selectOption("hinge");
  await activate(page, page.getByRole("main").getByRole("link", { name: "Rising hinge" }));
  await expect(page.getByRole("heading", { level: 1, name: "Rising hinge" })).toBeVisible();

  const value = page.getByRole("button", { name: /^steel ?, Material, show source$/ });
  await activate(page, value);
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("OS.410A");
  await expect(sheet.getByRole("img", { name: /Supplier page ossenby/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(value).toBeFocused();
});

for (const route of ["", "sources", "review", "shop", "product/ossenby-3-r1", "report"]) {
  test(`no serious accessibility finding or sideways scroll on /${route}`, async ({ page }) => {
    await page.goto(`/#/${route}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("the source sheet has no serious accessibility finding", async ({ page }) => {
  await page.goto("/#/product/ossenby-3-r1");
  await page.getByRole("button", { name: /, Size, show source$/ }).click();
  const { violations } = await new AxeBuilder({ page }).include("dialog").analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});
