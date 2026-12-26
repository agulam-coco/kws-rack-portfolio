import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";

// Every test fails on a script error, a console error or a file that didn't load.
// The 3D boot screen and rack crawl on a test machine with no graphics chip, so
// only their own tests draw them (threeD: true). The rest of the tests get an
// empty file in their place: the boot screen runs without it, and the rack
// stays flat.
export const test = base.extend<{ errors: string[]; threeD: boolean }>({
    threeD: [false, { option: true }],
    page: async ({ page, threeD }, provide) => {
        if (!threeD) await page.route(/\/assets\/(patchbay|rack3d)-.*\.js$/, (r) => r.fulfill({ contentType: "text/javascript", body: "export const patchbay = undefined, rack3d = undefined;" }));
        await provide(page);
    },
    errors: [async ({ page, baseURL }, use) => {
        const errors: string[] = [];
        // Vercel adds this script itself; it doesn't exist on a local server
        await page.route("**/_vercel/**", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
        page.on("pageerror", (e) => errors.push(`script error: ${e.message}`));
        page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
        page.on("response", (r) => {
            if (r.url().startsWith(baseURL!) && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
        });
        await use(errors);
        expect(errors, "errors while using the page").toEqual([]);
    }, { auto: true }],
});
export { expect };

/** Opens a page and waits until it has something to show. */
export async function open(page: Page, path: string) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    if (path === "/") await expect(page.locator(".loader")).toHaveClass(/is-done/, { timeout: 40_000 });
    else if (path.startsWith("/projects/")) await expect(page.locator(".wu-body > *").first()).toBeVisible();
}

const TYPES: Record<string, RegExp> = {
    webp: /^image\/webp/, jpg: /^image\/jpeg/, jpeg: /^image\/jpeg/, png: /^image\/png/, svg: /^image\/svg/,
    mp4: /^video\/mp4/, pdf: /^application\/pdf/, xml: /xml/, txt: /^text\/plain/,
};

// A missing file still answers 200 with the home page (that's how the site's
// routing works), so checking the status isn't enough: check what came back.
export async function expectFile(request: APIRequestContext, url: string) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    const ext = new URL(url, "http://x").pathname.split(".").pop()!.toLowerCase();
    expect(TYPES[ext], `no rule for .${ext} files (${url})`).toBeTruthy();
    expect(res.headers()["content-type"], `${url} is missing or the wrong kind of file`).toMatch(TYPES[ext]);
    expect((await res.body()).length, `${url} is empty`).toBeGreaterThan(0);
}

/** Every address a page points at: links, pictures, videos, icons. */
export const addresses = (page: Page) => page.evaluate(() =>
    [...document.querySelectorAll("a, img, video, source, link[rel~=icon], link[rel=apple-touch-icon], meta[property='og:image']")]
        .flatMap((el) => ["href", "src", "poster", "content"].map((a) => el.getAttribute(a)))
        .filter((v): v is string => v !== null));
