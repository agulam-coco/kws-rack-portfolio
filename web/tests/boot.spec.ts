import { expect, open, test } from "./helpers";

test("the boot screen patches all eight ports one at a time, then goes away", async ({ page }) => {
    await page.goto("/");
    const loader = page.locator(".loader");
    // every count it passes through, noted inside the page so none are missed
    const counts = await loader.evaluate((el) => new Promise<number[]>((done) => {
        const seen = [Number(el.getAttribute("data-plugged"))];
        new MutationObserver(() => {
            const n = Number(el.getAttribute("data-plugged"));
            if (n !== seen.at(-1)) seen.push(n);
            if (n === 8) done(seen);
        }).observe(el, { attributeFilter: ["data-plugged"] });
    }));
    expect(counts.slice(1).every((n, i) => n === counts[i] + 1), `went ${counts}`).toBe(true);
    await expect(loader.locator("canvas")).toBeVisible();
    await expect(loader).toHaveClass(/is-done/);
});

test("every port's lights come on once its cable is in", async ({ page }) => {
    await page.goto("/");
    // columns of link-light green on the canvas, grouped into one run per lit port
    const lit = () => page.locator(".loader canvas").evaluate((c: HTMLCanvasElement) => {
        const { data, width } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
        const columns = new Set<number>();
        for (let i = 0; i < data.length; i += 4)
            if (data[i] < 130 && data[i + 1] > 220 && data[i + 2] < 190 && data[i + 3] === 255) columns.add((i / 4) % width);
        return [...columns].sort((a, b) => a - b).filter((x, n, all) => n === 0 || x - all[n - 1] > 3).length;
    });
    await expect.poll(lit, { intervals: [50] }).toBe(8);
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
