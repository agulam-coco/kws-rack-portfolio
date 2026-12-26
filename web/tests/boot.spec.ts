import { expect, open, test } from "./helpers";

test("the boot screen patches all eight ports, left to right, then goes away", async ({ page }) => {
    await page.goto("/");
    const cables = page.locator(".bl-cable");
    await expect(cables).toHaveCount(8);
    // watch the order they go in
    await page.waitForFunction(() => {
        const inPlace = [...document.querySelectorAll(".bl-cable")].map((c) => c.classList.contains("is-in"));
        const count = inPlace.filter(Boolean).length;
        if (inPlace.indexOf(false) !== -1 && inPlace.indexOf(false) < count) throw new Error("out of order");
        return count === 8;
    }, undefined, { polling: 20 });
    await expect(page.locator(".bl-leds.is-on")).toHaveCount(8);
    await expect(page.locator(".loader")).toHaveClass(/is-done/);
});

test("the light you pick is still on when you come back", async ({ page }) => {
    await open(page, "/");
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
