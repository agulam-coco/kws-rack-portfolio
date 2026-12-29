import { expect, open, test } from "./helpers";

/** Returns the scroll position. It runs in the page. */
const scrollY = () => window.scrollY;

test("reloading part way down starts again at the top", async ({ page }) => {
    // A slow picture delays the load event. At that event, the browser can restore the old scroll
    // position.
    await page.route("**/boot-bay.webp", async (r) => {
        await new Promise((done) => setTimeout(done, 1500));
        await r.continue();
    });
    await open(page, "/");
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(scrollY)).toBeGreaterThan(300);

    await page.reload();
    await expect(page.locator(".loader")).toHaveClass(/is-done/, { timeout: 40_000 });
    await page.waitForLoadState("load");
    await page.waitForTimeout(1000); // after this time, a restore is complete
    expect(await page.evaluate(scrollY)).toBe(0);
});

test("the page doesn't scroll behind the boot screen", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".loader")).toBeVisible();
    await page.mouse.move(300, 300);
    await page.mouse.wheel(0, 700);
    await page.keyboard.press("PageDown");
    await expect(page.locator(".loader")).toHaveClass(/is-done/, { timeout: 40_000 });
    await page.waitForTimeout(1000);
    expect(await page.evaluate(scrollY)).toBe(0);

    // After the boot screen, the page scrolls again.
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(scrollY)).toBeGreaterThan(300);
});
