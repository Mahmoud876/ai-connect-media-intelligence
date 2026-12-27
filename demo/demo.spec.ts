import { test, expect, type Page } from "@playwright/test";
import { columns } from "../e2e/comparison";
import { capture } from "../e2e/scripted";
import { replay, stored } from "./replay";

// Runs at full speed as a test, and slowly enough to follow in a visible browser. docs/DEMO.md has the words.
const beat = (page: Page, ms: number, headless?: boolean) => headless === false ? page.waitForTimeout(ms) : undefined;

test("contradicting sources, from an Arabic question to a report", async ({ page, headless }) => {
  test.setTimeout(headless ? 30_000 : 180_000);
  const { question } = stored("number-02");
  const sent = await replay(page, ["number-02", "report-05"], headless ? 0 : 1500);
  await beat(page, 4000, headless);

  // 1. An Arabic question over English and Arabic sources. The model picks the tools.
  await page.getByRole("button", { name: "Ask AI" }).click();
  const composer = page.getByPlaceholder("Ask about a source or topic…");
  await composer.pressSequentially(question, { delay: headless ? 0 : 25 });
  await composer.press("Enter");
  const references = page.getByRole("region", { name: "Answer references" });
  await expect(references).toContainText(/(\d+) of \1 references match/);
  const evidence = JSON.stringify(sent[1].messages.filter(row => row.role === "tool"));
  expect(evidence).toContain("٩٠ ميغاواط");
  await beat(page, 5000, headless);
  await references.getByRole("button", { name: /SL-103 §1/ }).first().click();
  await expect(page.locator("[dir=rtl] [data-cited=true]")).toContainText("٩٠ ميغاواط");
  await capture(page, "demo-arabic-question");
  await beat(page, 6000, headless);
  await page.getByRole("button", { name: "Ask AI" }).click();

  // 2. Three sources that disagree, side by side before any AI is involved.
  await page.getByRole("button", { name: "Try an example" }).click();
  await expect(columns(page)).toHaveCount(3);
  expect(sent).toHaveLength(2);
  await beat(page, 6000, headless);
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await expect(page.getByRole("button", { name: "Generate report" })).toBeVisible();
  expect(JSON.stringify(sent[3].messages)).toContain("The export meter shows 90 megawatts");
  await expect(page.locator(".legend")).not.toContainText("Check references");
  await expect(page.locator("#replay")).toContainText("Replay");
  await capture(page, "demo-comparison");
  await beat(page, 4000, headless);
  const conflict = page.locator(".analysis .conflict").first();
  await page.getByRole("heading", { name: "Conflicting claims" }).evaluate(node => node.scrollIntoView({ block: "start" }));
  await capture(page, "demo-conflict");
  await beat(page, 7000, headless);

  // 3. From the claim to the second in the transcript, and back.
  await conflict.getByRole("button", { name: /SL-109 00:13/ }).first().click();
  await expect(page.locator("[data-cited=true]")).toContainText("The export meter shows 90 megawatts");
  await capture(page, "demo-citation");
  await beat(page, 5000, headless);
  await page.getByRole("button", { name: "Back to the comparison" }).click();

  // 4. The reviewed analysis becomes a report without a second request.
  await page.getByRole("button", { name: "Generate report" }).click();
  await expect(page.getByRole("article", { name: "Report preview" })).toContainText("Publication timeline");
  await capture(page, "demo-report");
  await beat(page, 4000, headless);
  await page.locator(".report .conflict").first().evaluate(node => node.scrollIntoView({ block: "center", behavior: "smooth" }));
  await beat(page, 6000, headless);
  expect(sent).toHaveLength(4);
});

test("an Arabic report over English and Arabic sources", async ({ page, headless }) => {
  test.skip(!headless, "Part of the checks, not of the demonstration.");
  await page.emulateMedia({ colorScheme: "dark" });
  await replay(page, ["report-04"]);
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await page.getByRole("list", { name: "Example comparisons" }).getByRole("button", { name: /water/ }).click();
  await page.getByLabel("AI and report language").selectOption("ar");
  await page.getByRole("button", { name: "Compare with AI" }).click();
  await page.getByRole("button", { name: "Generate report" }).click();
  const report = page.getByRole("article", { name: "Report preview" });
  await expect(report).toHaveAttribute("dir", "rtl");
  await expect(report).toContainText("ثلاثة في المئة");
  await capture(page, "demo-arabic-report");
});
