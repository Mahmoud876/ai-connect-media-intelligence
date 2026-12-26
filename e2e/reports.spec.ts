import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import { arabic, english, railIds, savedReport, unsupported } from "../tests/fixtures/analysis";
import { capture, script, type Step } from "./scripted";

// The analyses below are written by hand. They show what the app does with an answer, never what a model says.
const read: Step = { calls: [{ name: "compare_sources", args: { sourceIds: railIds } }] };
const reply = (value: object): Step => ({ text: JSON.stringify(value) });

async function pick(page: Page, ids = railIds) {
  for (const id of ids) await page.getByRole("checkbox", { name: new RegExp("Select " + id) }).check();
}
async function compare(page: Page, ids = railIds) {
  await pick(page, ids);
  await page.getByRole("button", { name: "Compare selected sources" }).click();
  await expect(page.getByRole("heading", { name: "Compare sources", level: 1 })).toBeVisible();
}
const columns = (page: Page) => page.getByRole("group", { name: "Sources side by side" }).locator(":scope > section");

test("select, compare, generate, review evidence and export an English report", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const sent = await script(page, [read, reply(english)]);
  await compare(page);
  // Metadata, passages and order need no AI.
  await expect(columns(page)).toHaveCount(3);
  await expect(columns(page).locator(".meta")).toHaveText([/SL-108/, /SL-105/, /SL-102/]);
  await expect(columns(page).nth(0)).toContainText("June 15, 2026");
  await expect(columns(page).nth(0).locator("ol")).toHaveCSS("direction", "rtl");
  expect(sent).toHaveLength(0);

  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(page.getByRole("button", { name: "Generate report" })).toBeVisible();
  // The provider got the scoped evidence through the tool, with the order worked out for it.
  expect(sent).toHaveLength(2);
  const evidence = JSON.stringify(sent[1].messages.filter(row => row.role === "tool"));
  expect(evidence).toContain("publicationOrder");
  expect(evidence).toContain("We counted six open stations.");
  expect(evidence).not.toContain("SL-101");
  await expect(page.getByText(/References matched \(9\) · No supporting passage \(1\) · AI observation, no passage cited \(1\)/)).toBeVisible();
  // An English sentence that holds an Arabic name still reads left to right.
  const mixed = page.locator(".statement p", { hasText: "أخبار المرسى" });
  await expect(mixed).toHaveCSS("direction", "ltr");
  await expect(mixed.locator("bdi")).toHaveText("أخبار المرسى");
  await capture(page, "comparison");

  // A reference opens the original passage, and the way back keeps the analysis.
  await page.locator(".analysis").getByRole("button", { name: /SL-105 §1/ }).first().click();
  await expect(page.locator("[data-cited=true]")).toContainText("All eight stations");
  await page.getByRole("button", { name: "Back to the comparison" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();

  const report = page.getByRole("article", { name: "Report preview" });
  for (const heading of ["Executive summary", "Key findings", "Source comparison", "Conflicting claims",
    "Publication timeline", "Evidence references", "Information gaps", "Source appendix"]) {
    await expect(report.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  await expect(report.locator(".timeline li")).toHaveText([/June 15, 2026.*SL-108/, /June 18, 2026.*SL-105/, /June 21, 2026.*SL-102/]);
  await expect(report.locator(".statement", { hasText: "Ridership doubled" })).toContainText("No supporting passage");
  await capture(page, "report");
  await report.locator("figure").getByRole("button", { name: /SL-108 §1/ }).click();
  await expect(page.locator("[dir=rtl] [data-cited=true]")).toContainText("ست محطات فقط");
  await page.goBack();
  await expect(report).toBeVisible();

  const title = page.getByRole("textbox", { name: "Report title" });
  await title.fill("Station access: what opened?");
  await expect(report.getByRole("heading", { level: 1 })).toHaveText("Station access: what opened?");
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText("Report copied as Markdown")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download" }).click()]);
  expect(file.suggestedFilename()).toMatch(/^station-access-what-opened-\d{4}-\d{2}-\d{2}\.md$/);
  const saved = await readFile(await file.path(), "utf8");
  expect(saved.replaceAll("\r\n", "\n")).toBe(copied.replaceAll("\r\n", "\n"));
  expect(saved).toContain("# Station access: what opened?");
  expect(saved).toContain("[SL-102 00:12 | Nadia Saleh]");
  expect(saved).toContain("No supporting passage");
  expect(sent).toHaveLength(2);
});

test("a report survives reload and never changes with the selection", async ({ page }) => {
  await script(page, [read, reply(english)]);
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  const report = page.getByRole("article", { name: "Report preview" });
  const before = await report.innerText();
  await page.getByRole("button", { name: "All sources 16" }).click();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await pick(page, ["SL-103", "SL-109"]);
  await page.getByRole("button", { name: "Reports 1" }).click();
  expect(await report.innerText()).toBe(before);
  await page.reload();
  await expect(report).toBeVisible();
  expect(await report.innerText()).toBe(before);
  await page.getByRole("button", { name: "Delete report…" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(report).toBeVisible();
  await page.getByRole("button", { name: "Delete report…" }).click();
  await page.getByRole("button", { name: "Delete report", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reports 0" })).toBeVisible();
  await expect(page.getByText("Compare sources with AI, then generate a report.")).toBeVisible();
});

test("a new selection never replaces an unsaved analysis or leaks into its tools", async ({ page }) => {
  const sent = await script(page, [read, reply(english), { calls: [{ name: "compare_sources", args: { sourceIds: ["SL-103", "SL-105"] } }] }, reply(english)]);
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(page.locator(".analysis")).toBeVisible();
  await page.getByRole("button", { name: "All sources 16" }).click();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await compare(page, ["SL-103", "SL-109"]);
  await expect(page.getByRole("note")).toContainText("Switching discards the AI analysis below");
  await expect(page.locator(".analysis")).toBeVisible();
  await page.getByRole("button", { name: "Compare the selection" }).click();
  await expect(page.locator(".analysis")).toHaveCount(0);
  await expect(columns(page)).toHaveCount(2);
  // The scripted answer asks for and cites sources of the previous comparison. The scope refuses all of them.
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(page.getByText(/also listed claims for sources outside this comparison.*SL-102, SL-105, SL-108/)).toBeVisible();
  expect(JSON.stringify(sent[3].messages.filter(row => row.role === "tool"))).toContain("SOURCE_UNAVAILABLE");
  await expect(page.locator(".analysis button", { hasText: "SL-1" })).toHaveCount(0);
  await expect(page.locator(".analysis").getByText("Source unavailable in this scope.").first()).toBeVisible();
});

test("failed, malformed and stopped generations keep nothing and can be repeated", async ({ page }) => {
  await script(page, [{ fail: 402 }, read, { text: JSON.stringify(english).slice(0, -40) }, { hang: true }, read, reply(english), { fail: 500 }]);
  await compare(page);
  const run = page.getByRole("button", { name: /^Compare (with AI|again)$/ });
  const make = page.getByRole("button", { name: "Generate report" });
  const status = page.locator(".run-status");
  await run.click();
  await expect(status).toContainText("Nothing was kept.");
  await expect(make).toHaveCount(0);
  await run.click();
  await expect(status).toContainText("cut off or not in the expected format");
  await expect(make).toHaveCount(0);
  await run.click();
  await expect(status).toContainText("Waiting for the AI");
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(status).toContainText("Stopped before it finished");
  await expect(make).toHaveCount(0);
  await expect(columns(page)).toHaveCount(3);
  await run.click();
  await expect(make).toBeVisible();
  await expect(page.getByRole("button", { name: "Reports 0" })).toBeVisible();
  // A failed retry leaves the finished analysis alone.
  await run.click();
  await expect(status).toContainText("The earlier English analysis is still below.");
  await expect(page.locator(".analysis")).toBeVisible();
  await make.click();
  await expect(page.getByRole("article", { name: "Report preview" })).toBeVisible();
});

test("an Arabic report in dark mode on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  const sent = await script(page, [read, reply(arabic)]);
  await compare(page);
  await page.getByRole("combobox", { name: "AI and report language" }).selectOption("ar");
  await capture(page, "mobile-comparison");
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  expect(JSON.stringify(sent[0].messages.at(-1))).toContain("بالعربية");
  const report = page.getByRole("article", { name: "Report preview" });
  await expect(report).toHaveCSS("direction", "rtl");
  await expect(report.getByRole("heading", { name: "الملخص التنفيذي" })).toBeVisible();
  await expect(report.locator(".timeline li").first()).toContainText("15 يونيو 2026");
  await expect(report.locator(".statement bdi[lang=en]", { hasText: "Bayline TV" })).toHaveCSS("direction", "ltr");
  await expect(report.locator("blockquote[lang=en]").first()).toHaveCSS("direction", "ltr");
  // The count of cited passages reads 1/5, not 5/1, and cannot break across lines.
  await expect(report.locator(".appendix", { hasText: "SL-102" })).toContainText(/: 1\/5$/);
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(390);
  await capture(page, "mobile-report-arabic");
  await page.getByRole("button", { name: "Back to reports" }).click();
  await expect(page.getByRole("button", { name: /القطار الساحلي/ })).toBeVisible();
});

test("printing shows the whole report and none of the workspace", async ({ page }) => {
  await script(page, [read, reply(english)]);
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  const report = page.getByRole("article", { name: "Report preview" });
  await expect(report).toBeVisible();
  for (const hidden of [".top", "aside", ".report-list", ".report-bar", ".snapshot"]) await expect(page.locator(hidden)).toBeHidden();
  // Nothing may stay inside a scrolling box, or the printer cuts it off.
  expect(await report.evaluate(node => {
    for (let box = node.parentElement; box; box = box.parentElement) {
      if (box !== document.documentElement && box.scrollHeight > box.clientHeight + 1 && getComputedStyle(box).overflowY !== "visible") return box.className;
    }
    return "";
  })).toBe("");
  await expect(report).toHaveCSS("color", "rgb(20, 21, 26)");
  const pdf = await page.pdf();
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)!.length).toBeGreaterThan(1);
});

test("comparison works without an account, by keyboard, within its limits and with storage blocked", async ({ page }) => {
  await page.goto("/");
  await pick(page, ["SL-101"]);
  const button = page.getByRole("button", { name: "Compare selected sources" });
  await expect(button).toBeDisabled();
  await pick(page, ["SL-102", "SL-103", "SL-104", "SL-105", "SL-106", "SL-107"]);
  await expect(button).toBeDisabled();
  await expect(page.getByText("Compare up to 6 sources at a time.")).toBeVisible();
  await page.getByRole("checkbox", { name: /Select SL-107/ }).uncheck();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(columns(page)).toHaveCount(6);
  await expect(page.getByRole("region", { name: "Compare sources" })).toBeFocused();
  await page.getByRole("button", { name: "Connect AI to compare" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Generate report" })).toHaveCount(0);
  await page.getByRole("button", { name: "Open SL-106 00:08" }).press("Enter");
  await expect(page.locator("[data-cited=true]")).toContainText("ثلاثة في المئة");
  await page.goBack();
  await expect(columns(page)).toHaveCount(6);
  await page.reload();
  await expect(columns(page)).toHaveCount(6);
});

test("a full browser store keeps the report usable and says it is temporary", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("signallens.reports")) throw new DOMException("full", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await script(page, [read, reply(english)]);
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  await expect(page.getByRole("article", { name: "Report preview" })).toBeVisible();
  await expect(page.getByText(/Storage is full or unavailable/)).toBeVisible();
  await page.getByRole("textbox", { name: "Report title" }).fill("Still editable");
  await expect(page.getByRole("heading", { name: "Still editable" })).toBeVisible();
});

test("an answer without evidence is shown as incomplete and never becomes a report", async ({ page }) => {
  const sent = await script(page, [reply(unsupported), read, reply(unsupported),
    { calls: [{ name: "compare_sources", args: { sourceIds: ["SL-105", "SL-108"] } }] }, reply(english), read, reply(english)]);
  await compare(page);
  const run = page.getByRole("button", { name: /^Compare (with AI|again)$/ });
  const make = page.getByRole("button", { name: "Generate report" });
  const notice = page.getByRole("group", { name: "Incomplete analysis" });
  // No tool call at all, exactly as reported in review.
  await run.click();
  await expect(notice).toContainText("no report can be made from it");
  await expect(notice).toContainText("SL-108, SL-105, SL-102");
  await expect(page.locator(".statement", { hasText: "A single unsupported sentence." })).toContainText("No supporting passage");
  await expect(make).toHaveCount(0);
  await capture(page, "incomplete-analysis");
  // The sources were read, but the answer is only a summary.
  await run.click();
  await expect(notice).toContainText("did not compare the sources");
  await expect(notice).not.toContainText("did not read");
  await expect(make).toHaveCount(0);
  // One selected source was never read. The conflict that was found stays visible.
  await run.click();
  await expect(notice).toContainText(/did not read.*SL-102/);
  await expect(page.locator(".conflict")).toContainText("All eight opened.");
  await expect(make).toHaveCount(0);
  await run.click();
  await expect(make).toBeVisible();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reports 0" })).toBeVisible();
  expect(sent).toHaveLength(7);
});

test("an incomplete retry keeps the complete analysis and can still be read", async ({ page }) => {
  await script(page, [read, reply(english), reply({ ...unsupported, conflicts: [{ topic: "A new conflict", positions: ["One.", "Two."] }] })]);
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await page.getByRole("button", { name: "Compare again" }).click();
  const notice = page.getByRole("group", { name: "Incomplete analysis" });
  await expect(notice).toContainText("The complete analysis is kept");
  await expect(page.locator(".conflict")).toContainText("All eight opened.");
  await notice.getByRole("button", { name: "Show the incomplete answer" }).click();
  await expect(page.locator(".conflict")).toContainText("A new conflict");
  await expect(page.getByRole("button", { name: "Generate report" })).toHaveCount(0);
  await notice.getByRole("button", { name: "Show the complete analysis" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  await expect(page.getByRole("article", { name: "Report preview" })).toContainText("All eight opened.");
});

test("a report is never generated in a language other than the selected one", async ({ page }) => {
  await script(page, [read, reply(english), { fail: 500 }, read, reply(english), read, reply(arabic)]);
  await compare(page);
  const language = page.getByRole("combobox", { name: "AI and report language" });
  const make = page.getByRole("button", { name: "Generate report" });
  const saveEnglish = page.getByRole("button", { name: "Save English report" });
  const report = page.getByRole("article", { name: "Report preview" });
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(make).toBeVisible();
  await language.selectOption("ar");
  await expect(make).toHaveCount(0);
  await expect(page.locator(".run-status")).toContainText("The analysis below is in English");
  await capture(page, "language-mismatch");
  // Saving the earlier language is possible, but only by name.
  await saveEnglish.click();
  await expect(report).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(language).toHaveValue("ar");

  // Neither a failed run nor an answer in the wrong language replaces the English analysis.
  await page.getByRole("button", { name: "Compare in Arabic" }).click();
  await expect(page.locator(".run-status")).toContainText("The earlier English analysis is still below.");
  await expect(make).toHaveCount(0);
  await expect(saveEnglish).toBeVisible();
  await page.getByRole("button", { name: "Compare in Arabic" }).click();
  await expect(page.getByRole("group", { name: "Incomplete analysis" })).toContainText("not in the language chosen");
  await expect(make).toHaveCount(0);
  await expect(page.locator(".conflict")).toContainText("All eight opened.");

  await page.getByRole("button", { name: "Compare in Arabic" }).click();
  await make.click();
  await expect(report).toHaveAttribute("lang", "ar");
  await expect(report).toHaveCSS("direction", "rtl");
});

const reportsKey = "signallens.reports.v1";
const stored = (page: Page, key = reportsKey) => page.evaluate(name => localStorage.getItem(name), key);

test("damaged report storage is never overwritten and can be recovered", async ({ page }) => {
  await script(page, [read, reply(english)]);
  // Two intact reports followed by one that was cut off.
  const damaged = JSON.stringify([savedReport("one"), savedReport("two"), savedReport("three")]).slice(0, -400);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [reportsKey, damaged]);
  await page.reload();
  await compare(page);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  await expect(page.getByRole("article", { name: "Report preview" })).toBeVisible();
  expect(await stored(page)).toBe(damaged);
  await expect(page.getByText("not saved in this browser yet")).toBeVisible();
  const notice = page.getByRole("group", { name: "Report storage" });
  await expect(notice).toContainText("Nothing has been deleted or overwritten");
  await capture(page, "damaged-storage");
  await page.getByRole("textbox", { name: "Report title" }).fill("Made after the damage");
  expect(await stored(page)).toBe(damaged);
  const [file] = await Promise.all([page.waitForEvent("download"), notice.getByRole("button", { name: "Download damaged data" }).click()]);
  expect(await readFile(await file.path(), "utf8")).toBe(damaged);

  await notice.getByRole("button", { name: "Recover reports" }).click();
  await expect(page.getByText("2 reports recovered")).toBeVisible();
  for (const name of [/Made after the damage/, /Saved one/, /Saved two/]) {
    await expect(page.locator(".report-list").getByRole("button", { name })).toBeVisible();
  }
  await expect(page.getByText("not saved in this browser yet")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Reports 3" })).toBeVisible();
  const copy = reportsKey + ".damaged-1";
  expect(await stored(page, copy)).toBe(damaged);
  await notice.getByRole("button", { name: "Delete copy…" }).click();
  await notice.getByRole("button", { name: "Cancel" }).click();
  expect(await stored(page, copy)).toBe(damaged);
  await notice.getByRole("button", { name: "Delete copy…" }).click();
  await notice.getByRole("button", { name: "Delete copy", exact: true }).click();
  await expect(notice).toHaveCount(0);
  expect(await stored(page, copy)).toBeNull();
  await expect(page.getByRole("button", { name: "Reports 3" })).toBeVisible();
});

test("recovery without room for a copy changes nothing until the data is downloaded", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.includes(".damaged-")) throw new DOMException("full", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await page.goto("/");
  const damaged = JSON.stringify([savedReport("one")]) + "}";
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [reportsKey, damaged]);
  await page.reload();
  await page.getByRole("button", { name: "Reports 0" }).click();
  const notice = page.getByRole("group", { name: "Report storage" });
  await notice.getByRole("button", { name: "Recover reports" }).click();
  await expect(notice).toContainText("nothing was changed");
  expect(await stored(page)).toBe(damaged);
  const without = notice.getByRole("button", { name: "Recover without a copy" });
  await expect(without).toHaveCount(0);
  await Promise.all([page.waitForEvent("download"), notice.getByRole("button", { name: "Download damaged data" }).click()]);
  await without.click();
  await expect(page.getByRole("button", { name: "Reports 1" })).toBeVisible();
  await expect(notice).toHaveCount(0);
});
