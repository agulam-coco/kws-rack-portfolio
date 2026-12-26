import { PATHS, PROJECTS } from "./expected";
import { expect, open, test } from "./helpers";

for (const path of PATHS) {
    test(`${path} loads with no errors and no sideways scroll`, async ({ page }) => {
        await open(page, path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page.locator(".lost")).toHaveCount(0);
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(extra).toBeLessThanOrEqual(1);
    });
}

for (const p of PROJECTS) {
    test(`/projects/${p.id} is the ${p.name} write-up`, async ({ page }) => {
        await open(page, `/projects/${p.id}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.name);
        await expect(page).toHaveTitle(`${p.name} | Jason Chigabatia`);
        expect((await page.locator(".wu-body").innerText()).length).toBeGreaterThan(100);
    });
}

test("old addresses still work", async ({ page }) => {
    await page.goto("/projects/mixer-lights");
    await expect(page).toHaveURL("/projects/decibulb");
    await page.goto("/recruiters");
    await expect(page).toHaveURL("/quick");
});

test("an unknown address shows the not-found page with a way home", async ({ page }) => {
    for (const path of ["/nope", "/projects/nope"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: "Nothing on this shelf" })).toBeVisible();
    }
    await page.getByRole("link", { name: "Back to the rack" }).click();
    await expect(page).toHaveURL("/");
});
