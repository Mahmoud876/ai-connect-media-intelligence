import { test, expect, type Page } from "@playwright/test";
import axeCore from "axe-core";
import { library } from "../src/lib/library";
import { savedReport, english } from "../tests/fixtures/analysis";
import { columns, compare, pick, read, reply } from "./comparison";
import { capture, script } from "./scripted";

const start = (page: Page) => page.getByRole("region", { name: "Getting started" });
const examples = (page: Page) => page.getByRole("list", { name: "Example comparisons" });

test("a new reader reaches a comparison in one step, without an account", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", request => { if (!["127.0.0.1", "localhost"].includes(new URL(request.url()).hostname)) outside.push(request.url()); });
  await page.goto("/");
  await expect(start(page)).toContainText(/Select.*Compare.*Report/s);
  await start(page).getByRole("button", { name: "Try an example" }).click();
  await expect(columns(page).locator(".meta")).toHaveText([/SL-114/, /SL-109/, /SL-103/]);
  await expect(columns(page).nth(1)).toContainText("The export meter shows 90 megawatts");
  await expect(page.getByText(/need no AI account/)).toBeVisible();
  await expect(page).toHaveTitle("Compare sources · SignalLens");
  expect(outside).toEqual([]);

  // The example is an ordinary selection, and the introduction does not come back.
  await page.getByRole("button", { name: /^All sources/ }).click();
  await expect(page.getByText("3 selected")).toBeVisible();
  await expect(start(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("3 selected")).toBeVisible();
  await expect(start(page)).toHaveCount(0);
});

test("the introduction can be closed, and an example never replaces the reader's selection", async ({ page }) => {
  await page.goto("/");
  // It sits below a short list as well, and makes room once the reader selects something.
  await page.locator("#source-search").fill("SL-106");
  await expect(page.locator(".entry")).toHaveCount(1);
  const [card, list] = [await start(page).boundingBox(), await page.locator(".sources").boundingBox()];
  expect(card!.y + card!.height).toBeCloseTo(list!.y + list!.height, 0);
  await page.getByRole("button", { name: "Clear search" }).click();
  await pick(page, ["SL-101"]);
  await expect(start(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Clear selection" }).click();
  await start(page).getByRole("button", { name: "Close" }).click();
  await expect(start(page)).toHaveCount(0);
  await expect(page.locator("#source-search")).toBeFocused();
  await pick(page, ["SL-101"]);
  await expect(page.getByText("Select one more source to compare.")).toBeVisible();
  await page.reload();
  await expect(start(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Compare", exact: true }).first().click();
  await expect(examples(page).getByRole("listitem")).toHaveCount(3);
  await capture(page, "examples");
  await examples(page).getByRole("button", { name: /stations/ }).click();
  await expect(columns(page).locator(".meta")).toHaveText([/SL-108/, /SL-105/, /SL-102/]);
  await page.getByRole("button", { name: /^Selected/ }).click();
  await expect(page.locator(".entry")).toHaveCount(1);
  await expect(page.locator(".entry")).toHaveAttribute("data-source", "SL-101");
});

test("a running comparison stays visible from the library, and leaving the page asks first", async ({ page }) => {
  const sent = await script(page, [{ hang: true }, read, reply(english)]);
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(page.locator(".run-status")).toContainText("one to two minutes");
  await expect.poll(() => sent.length).toBe(1);
  await page.getByRole("button", { name: /^All sources/ }).click();
  const running = page.getByRole("button", { name: "Compare, AI is working" });
  await expect(running).toBeVisible();
  await running.click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(running).toHaveCount(0);

  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(page.getByRole("button", { name: "Generate report" })).toBeVisible();
  // The analysis exists only in this tab until a report is made from it.
  const asked: string[] = [];
  page.on("dialog", dialog => { asked.push(dialog.type()); void dialog.accept(); });
  await page.reload();
  expect(asked).toEqual(["beforeunload"]);
  await page.reload();
  expect(asked).toHaveLength(1);
});

test("a failed source check in the panel can be repeated", async ({ page }) => {
  let broken = true;
  await page.route("**/api/mcp**", route => broken ? route.abort() : route.continue());
  await page.goto("/");
  await page.getByRole("button", { name: "Ask AI" }).click();
  const panel = page.locator(".scope-controls");
  await expect(panel.getByRole("status")).toHaveText("Could not verify sources", { timeout: 20_000 });
  broken = false;
  await panel.getByRole("button", { name: "Check again" }).click();
  await expect(panel.getByRole("status")).toHaveText("16 sources");
  await expect(panel.getByRole("button", { name: "Check again" })).toHaveCount(0);
});

test("each short message stays for its full time", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.install();
  await page.goto("/?source=SL-101");
  await page.getByRole("button", { name: "Copy reference" }).click();
  await expect(page.getByText("Reference copied")).toBeVisible();
  await page.clock.runFor(1500);
  await page.getByRole("button", { name: "Copy source link" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  await page.clock.runFor(1500);
  await expect(page.getByText("Link copied")).toBeVisible();
  await page.clock.runFor(1000);
  await expect(page.getByText("Link copied")).toHaveCount(0);
});

test("a crash and a wrong address lead back to the library and lose nothing", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Date.prototype.toLocaleDateString;
    Date.prototype.toLocaleDateString = function (...args) {
      if (sessionStorage.getItem("break")) throw new Error("Test failure");
      return original.apply(this, args as []);
    };
  });
  await page.goto("/");
  await pick(page, ["SL-101", "SL-102"]);
  await page.evaluate(() => sessionStorage.setItem("break", "1"));
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Something went wrong");
  await expect(page.getByRole("main")).toContainText("saved reports are still in this browser");
  await page.evaluate(() => sessionStorage.removeItem("break"));
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("2 selected")).toBeVisible();

  const response = await page.goto("/missing");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await page.getByRole("link", { name: "Open the library" }).click();
  await expect(page.getByText("2 selected")).toBeVisible();
});

test("keyboard users can skip the navigation, and every screen names itself", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Source library · SignalLens");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  expect(new URL(page.url()).hash).toBe("");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("checkbox", { name: "Select all visible sources" })).toBeFocused();
  await page.locator("[data-source=SL-106]").click();
  await expect(page).toHaveTitle(`${library.find(row => row.id === "SL-106")!.title} · SignalLens`);
  await page.getByRole("button", { name: /^Reports/ }).click();
  await expect(page).toHaveTitle("Reports · SignalLens");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Reports/);
});

const screens: Record<string, (page: Page) => Promise<void>> = {
  library: async () => {},
  "Arabic source": async page => { await page.goto("/?source=SL-103"); },
  examples: async page => { await go(page, "Compare"); },
  comparison: async page => {
    await go(page, "Compare");
    await examples(page).getByRole("button").first().click();
    await expect(columns(page)).toHaveCount(3);
  },
  reports: async page => {
    await go(page, "Reports 1");
    await page.locator(".report-list > button").click();
    await expect(page.getByRole("article", { name: "Report preview" })).toBeVisible();
  },
  guide: async page => {
    await menu(page);
    await page.getByRole("button", { name: "Workspace guide" }).click();
    await expect(page.getByRole("dialog", { name: "Workspace guide" })).toBeVisible();
  },
};
async function menu(page: Page) {
  const button = page.getByRole("button", { name: "Open navigation" });
  if (await button.isVisible()) await button.click();
}
async function go(page: Page, name: string) {
  await menu(page);
  await page.getByRole("navigation").getByRole("button", { name, exact: true }).click();
}

for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
  for (const theme of ["light", "dark"] as const) {
    test(`no accessibility violation or sideways scrolling on ${size} in ${theme} mode`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.addInitScript(reports => localStorage.setItem("signallens.reports.v1", reports), JSON.stringify([savedReport("one")]));
      for (const [name, open] of Object.entries(screens)) {
        await page.goto("/");
        await open(page);
        await page.evaluate(axeCore.source);
        // The provider's own panel is not ours to change, so it is left out.
        const found = await page.evaluate(async () => {
          const axe = (window as unknown as { axe: typeof axeCore }).axe;
          const result = await axe.run({ exclude: [['[class^="aic-"]']] }, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
            rules: { "page-has-heading-one": { enabled: false } } });
          return result.violations.map(row => `${row.id}: ${row.nodes.map(node => node.target.join(" ")).join(", ")}`);
        });
        expect.soft(found, name).toEqual([]);
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0);
      }
    });
  }
}
