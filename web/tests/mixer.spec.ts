import { expect, open, test } from "./helpers";

test("a fader settles even when its release goes missing", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // the rack holds still
    await open(page, "/");
    const faders = page.locator(".fader");
    await faders.nth(1).hover(); // scrolls to it and waits until it stops moving

    // drag the second fader to the top, then lose the pointer instead of releasing it
    const slot = (await faders.nth(1).boundingBox())!;
    const x = slot.x + slot.width / 2;
    await faders.nth(1).evaluate((el) => el.addEventListener("pointerdown", (e) => { el.dataset.pointer = String((e as PointerEvent).pointerId); }));
    await page.mouse.move(x, slot.y + slot.height - 4);
    await page.mouse.down();
    await page.mouse.move(x, slot.y, { steps: 5 });
    await faders.nth(1).evaluate((el) => el.releasePointerCapture(Number(el.dataset.pointer)));
    await page.mouse.move(0, 0);
    await page.mouse.up();
    // it counts as let go: that light is on, and nothing is left holding the cap
    await expect(faders.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(faders.nth(1).locator(".fader-cap")).not.toHaveAttribute("style", /bottom/);
});
