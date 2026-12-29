import { PROJECTS } from "./expected";
import { expect, open, test } from "./helpers";

// These tests draw the 3D rack. They run one at a time, because the rack is slow without a
// graphics chip.
test.use({ threeD: true });
test.describe.configure({ mode: "default", timeout: 120_000 });

test("the 3D rack draws over the flat one, and comes back after a write-up", async ({ page }) => {
    await open(page, "/");
    const drawn = page.locator(".rack.is-3d canvas.rack-3d[data-drawn]");
    await expect(drawn).toHaveCount(1, { timeout: 60_000 });
    await page.locator(`.rack [data-project="${PROJECTS[1].id}"]`).click({ force: true });
    await expect(page).toHaveURL(`/projects/${PROJECTS[1].id}`);
    await page.goBack();
    await expect(drawn).toHaveCount(1, { timeout: 60_000 });
});

test("without WebGL the flat rack stays", async ({ page }) => {
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, c, a) => String(a[0]).startsWith("webgl") ? null : Reflect.apply(f, c, a) }); });
    await page.route(/\/assets\/(patchbay|engine)-.*\.js$/, (r) => r.fulfill({ contentType: "text/javascript", body: "export const patchbay = undefined;" }));
    await page.route("**/_vercel/**", (r) => r.fulfill({ body: "" }));
    await open(page, "/");
    await page.waitForTimeout(2000);
    await expect(page.locator(".rack")).not.toHaveClass(/is-3d/);
});
