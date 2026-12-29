import { expect, open, test } from "./helpers";
import type { Page } from "@playwright/test";

/**
 * Returns a number for the item that has the focus. Two links with the same text get different
 * numbers.
 */
const focused = (page: Page) => page.evaluate(() => [...document.querySelectorAll("*")].indexOf(document.activeElement!));

test("Tab reaches everything on the home page, and Shift+Tab walks back the same way", async ({ page }) => {
    await open(page, "/");
    const all = await page.locator("main a, main button, main input").count();
    const forward: number[] = [];
    for (let i = 0; i < all; i++) { await page.keyboard.press("Tab"); forward.push(await focused(page)); }
    expect(new Set(forward).size).toBe(all);
    const back = [forward[all - 1]];
    for (let i = 1; i < all; i++) { await page.keyboard.press("Shift+Tab"); back.push(await focused(page)); }
    expect(back.reverse()).toEqual(forward);
});

test("nothing under the boot screen can be tabbed to", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".view")).toHaveAttribute("inert", "");
    await expect(page.locator(".view")).not.toHaveAttribute("inert", "", { timeout: 40_000 });
});

test("a switch port pressed with a key takes focus with it", async ({ page }) => {
    await open(page, "/");
    await page.locator('.port[data-port="decibulb"]').press("Enter");
    await expect(page.locator('[data-project="decibulb"], [data-name="decibulb"] a').and(page.locator(":focus"))).toHaveCount(1);
});

test("moving between pages puts focus on the new page", async ({ page }) => {
    await open(page, "/quick");
    await page.getByRole("link", { name: "Write-up" }).first().press("Enter");
    await expect(page.locator("main.writeup")).toBeFocused();
});
