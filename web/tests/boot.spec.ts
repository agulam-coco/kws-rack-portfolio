import { expect, open, test } from "./helpers";

// These tests draw the real 3D scene. They run one at a time, because the scene is slow without a
// graphics chip.
test.use({ threeD: true });
test.describe.configure({ mode: "default", timeout: 120_000 });

test("the boot screen patches all eight ports one at a time, then goes away", async ({ page }) => {
    await page.goto("/");
    const loader = page.locator(".loader");
    // The page records each count, so that the test does not miss one.
    const counts = await loader.evaluate((el) => new Promise<number[]>((done) => {
        const seen = [Number(el.getAttribute("data-plugged"))];
        new MutationObserver(() => {
            const n = Number(el.getAttribute("data-plugged"));
            if (n !== seen.at(-1)) seen.push(n);
            if (n === 8) done(seen);
        }).observe(el, { attributeFilter: ["data-plugged"] });
    }));
    expect(counts.slice(1).every((n, i) => n === counts[i] + 1), `went ${counts}`).toBe(true);
    await expect(loader.locator("canvas")).toHaveCount(1);
    await expect(loader).toHaveClass(/is-done/);
});

test("every port's lights come on once its cable is in", async ({ page }) => {
    // With less motion, the cables do not move. Thus the result is the same on all computers.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".loader canvas")).toHaveAttribute("data-lit", "8", { timeout: 90_000 });
});

test("the light you pick is still on when you come back", async ({ page }) => {
    await open(page, "/");
    /** Returns the current color of the page. */
    const field = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--field").trim());
    expect(await field()).toBe("#f7a8c4");
    await page.getByRole("slider", { name: "Lights" }).fill("1");
    expect(await field()).toBe("#9fc2ea");
    await page.reload();
    await expect(page.locator("main")).toBeVisible();
    expect(await field()).toBe("#9fc2ea");
    await open(page, "/quick");
    expect(await field()).toBe("#9fc2ea");
});

test("a damaged or unknown saved light falls back to the first", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("light", "plaid"));
    await open(page, "/");
    await expect(page.getByRole("slider", { name: "Lights" })).toHaveValue("0");
});

test("a picture of the switch shows before any code has loaded", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("light", "blue"));
    await page.route(/\.js(\?|$)/, (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
    await page.goto("/");
    const picture = page.locator(".boot-wait img");
    await expect(picture).toBeVisible();
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(159, 194, 234)");
});

test("the 3D switch takes over from the picture", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".loader canvas[data-lit]")).toHaveCount(1, { timeout: 40_000 });
    await expect(page.locator(".boot-wait")).toHaveCount(0);
});
