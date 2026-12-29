import type { Page } from "@playwright/test";
import { PROJECTS } from "./expected";
import { expect, open, test } from "./helpers";

/** Finds a project in the list. */
const item = (page: Page, id: string) => page.locator(`li[data-name="${id}"]`);
/** Returns the distance from the top of the window to a project, in px. */
const top = (page: Page, id: string) => item(page, id).evaluate((el) => Math.round(el.getBoundingClientRect().top));

/** Moves one finger on the screen: 1 scrolls down, and -1 scrolls up. */
async function swipe(page: Page, direction: 1 | -1) {
    const cdp = await page.context().newCDPSession(page);
    const { width, height } = page.viewportSize()!;
    /** Sends one touch event to the browser. */
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y = 0) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: width / 2, y }] });
    const reach = Math.round(height * 0.3);
    const from = height / 2 + direction * reach;
    await touch("touchStart", from);
    for (let i = 1; i <= 9; i++) {
        await touch("touchMove", from - direction * i * Math.round(reach / 4.5));
        await page.waitForTimeout(16);
    }
    await touch("touchEnd");
    await cdp.detach();
}

for (const [name, size] of [["small", { width: 375, height: 568 }], ["regular", { width: 390, height: 664 }], ["large", { width: 430, height: 740 }]] as const) {
    test(`each project fills a ${name} phone screen, with nothing cut off`, async ({ page }) => {
        await page.setViewportSize(size);
        await open(page, "/");
        for (const p of PROJECTS) {
            const box = await item(page, p.id).evaluate((li) => {
                const edge = li.getBoundingClientRect();
                /** Returns true if an element is fully in the screen of its project. */
                const inside = (s: string) => {
                    const r = li.querySelector(s)!.getBoundingClientRect();
                    return r.height > 0 && r.top >= edge.top && r.bottom <= edge.bottom;
                };
                return { height: Math.round(edge.height), name: inside("b"), words: inside(".about"), token: inside(".token") };
            });
            expect(box, p.name).toEqual({ height: size.height, name: true, words: true, token: true });
        }
    });
}

test("one swipe moves one project, down and back up", async ({ page }) => {
    await open(page, "/");
    await item(page, PROJECTS[0].id).evaluate((el) => el.scrollIntoView());
    const order = [...PROJECTS.slice(1), ...[...PROJECTS].reverse().slice(1)];
    for (const [i, p] of order.entries()) {
        await swipe(page, i < PROJECTS.length - 1 ? 1 : -1);
        await expect.poll(() => top(page, p.id), { message: `should lock on ${p.name}` }).toBe(0);
    }
});

test("you can scroll freely through the name and rack to the first project", async ({ page }) => {
    await open(page, "/");
    const seen: number[] = [];
    for (let i = 0; i < 8 && (await top(page, PROJECTS[0].id)) > 0; i++) {
        await swipe(page, 1);
        await page.waitForTimeout(1000);
        seen.push(await page.evaluate(() => scrollY));
    }
    expect(seen, "scroll got stuck or jumped back").toEqual([...seen].sort((a, b) => a - b));
    expect(new Set(seen).size).toBe(seen.length);
    expect(await top(page, PROJECTS[0].id)).toBe(0);
});

for (const height of [568, 664]) {
    test(`the contact links at the very end can be reached and stay put (${height}px screen)`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height });
        await open(page, "/");
        await page.locator('[data-panel="contact"]').evaluate((el) => el.scrollIntoView());
        for (let i = 0; i < 5; i++) {
            await swipe(page, 1);
            await page.waitForTimeout(700);
        }
        // The page is at its end, with space below the last link.
        expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)).toBeLessThanOrEqual(1);
        const last = await page.locator('[data-panel="contact"] .names li').last().boundingBox();
        expect(last!.y + last!.height).toBeLessThanOrEqual(height - 24);
    });
}

for (const [name, size] of [["small", { width: 375, height: 568 }], ["regular", { width: 390, height: 664 }], ["large", { width: 430, height: 740 }]] as const) {
    test(`the first screen of a ${name} phone is the name, the words and the lights, without the rack`, async ({ page }) => {
        await page.setViewportSize(size);
        await open(page, "/");
        for (const s of [".wall", ".strip-links", ".lights"]) {
            const box = (await page.locator(s).boundingBox())!;
            expect(box.y + box.height, `${s} fits`).toBeLessThanOrEqual(size.height);
        }
        expect((await page.locator(".rack-box").boundingBox())!.y).toBeGreaterThanOrEqual(size.height);
        await swipe(page, 1);
        await expect.poll(async () => Math.round((await page.locator(".rack-box").boundingBox())!.y), { message: "one swipe locks onto the rack" }).toBe(14);
    });
}
