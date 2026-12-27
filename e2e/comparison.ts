import { expect, type Page } from "@playwright/test";
import { railIds } from "../tests/fixtures/analysis";
import type { Step } from "./scripted";

// The analyses below are written by hand. They show what the app does with an answer, never what a model says.
export const read: Step = { calls: [{ name: "compare_sources", args: { sourceIds: railIds } }] };
export const reply = (value: object): Step => ({ text: JSON.stringify(value) });

export async function pick(page: Page, ids = railIds) {
  for (const id of ids) await page.getByRole("checkbox", { name: new RegExp("Select " + id) }).check();
}
export async function compare(page: Page, ids = railIds) {
  await pick(page, ids);
  await page.getByRole("button", { name: "Compare selected sources" }).click();
  await expect(page.getByRole("heading", { name: "Compare sources", level: 1 })).toBeVisible();
}
export const columns = (page: Page) => page.getByRole("group", { name: "Sources side by side" }).locator(":scope > section");
