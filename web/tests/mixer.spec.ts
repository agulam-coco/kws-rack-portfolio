import { expect, open, test } from "./helpers";

test("a fader settles even when its release goes missing", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); // the rack does not move
    await open(page, "/");
    const faders = page.locator(".fader");
    await faders.nth(1).hover(); // scrolls to the fader and waits until it stops

    // Move the second fader to the top. Then lose the pointer without a release.
    const slot = (await faders.nth(1).boundingBox())!;
    const x = slot.x + slot.width / 2;
    await faders.nth(1).evaluate((el) => el.addEventListener("pointerdown", (e) => { el.dataset.pointer = String((e as PointerEvent).pointerId); }));
    await page.mouse.move(x, slot.y + slot.height - 4);
    await page.mouse.down();
    await page.mouse.move(x, slot.y, { steps: 5 });
    await faders.nth(1).evaluate((el) => el.releasePointerCapture(Number(el.dataset.pointer)));
    await page.mouse.move(0, 0);
    await page.mouse.up();
    // This is the same as a release: the light is on, and nothing holds the fader.
    await expect(faders.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(faders.nth(1).locator(".fader-cap")).not.toHaveAttribute("style", /bottom/);
});
