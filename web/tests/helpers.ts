import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";

/**
 * The base of all the tests. A test fails on a script error, a console error or a file that does
 * not load.
 *
 * The 3D boot screen and the 3D rack are slow without a graphics chip. Thus only their own tests
 * draw them (`threeD: true`). The other tests get an empty file as a replacement. The boot screen
 * then runs without the 3D scene, and the rack stays flat.
 */
export const test = base.extend<{ errors: string[]; threeD: boolean }>({
    threeD: [false, { option: true }],
    page: async ({ page, threeD }, provide) => {
        if (!threeD) await page.route(/\/assets\/(patchbay|rack3d)-.*\.js$/, (r) => r.fulfill({ contentType: "text/javascript", body: "export const patchbay = undefined, rack3d = undefined;" }));
        await provide(page);
    },
    errors: [async ({ page, baseURL }, use) => {
        const errors: string[] = [];
        // Vercel adds this script. It does not exist on a local server.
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

/** Opens a page and waits until its content shows. */
export async function open(page: Page, path: string) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    if (path === "/") await expect(page.locator(".loader")).toHaveClass(/is-done/, { timeout: 40_000 });
    else if (path.startsWith("/projects/")) await expect(page.locator(".wu-body > *").first()).toBeVisible();
}

/** The correct content type for each file extension. */
const TYPES: Record<string, RegExp> = {
    webp: /^image\/webp/, jpg: /^image\/jpeg/, jpeg: /^image\/jpeg/, png: /^image\/png/, svg: /^image\/svg/,
    mp4: /^video\/mp4/, pdf: /^application\/pdf/, xml: /xml/, txt: /^text\/plain/,
};

/**
 * Makes sure that a file exists and has the correct type.
 *
 * For a missing file, the server sends the home page with status 200. Vercel does this with the
 * rewrite rule in `vercel.json`, and the test server does the same. Thus a check of the status is
 * not sufficient.
 */
export async function expectFile(request: APIRequestContext, url: string) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    const ext = new URL(url, "http://x").pathname.split(".").pop()!.toLowerCase();
    expect(TYPES[ext], `no rule for .${ext} files (${url})`).toBeTruthy();
    expect(res.headers()["content-type"], `${url} is missing or the wrong kind of file`).toMatch(TYPES[ext]);
    expect((await res.body()).length, `${url} is empty`).toBeGreaterThan(0);
}

/** Returns all the addresses on a page: links, pictures, videos and icons. */
export const addresses = (page: Page) => page.evaluate(() =>
    [...document.querySelectorAll("a, img, video, source, link[rel~=icon], link[rel=apple-touch-icon], meta[property='og:image']")]
        .flatMap((el) => ["href", "src", "poster", "content"].map((a) => el.getAttribute(a)))
        .filter((v): v is string => v !== null));
