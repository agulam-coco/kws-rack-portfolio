import { EMAIL, GITHUB, LINKEDIN, PATHS, PROJECTS, SITE } from "./expected";
import { addresses, expect, expectFile, open, test } from "./helpers";

test("every link, picture, video and icon on every page exists", async ({ page, request }) => {
    test.setTimeout(240_000);
    const found = new Map<string, string>(); // address -> a page that contains it
    for (const path of PATHS) {
        await open(page, path);
        for (const a of await addresses(page)) if (!found.has(a)) found.set(a, path);
    }
    for (const [address, on] of found) {
        await test.step(`${address} (on ${on})`, async () => {
            expect(address.trim(), `empty link on ${on}`).not.toMatch(/^(|#|undefined|null|javascript:.*)$/);
            if (address.startsWith("mailto:")) return expect(address).toBe(`mailto:${EMAIL}`);
            const url = address.replace(SITE, "");
            if (/^https?:/.test(url)) return expect(url, "insecure link").toMatch(/^https:/);
            expect(url, `relative address on ${on}`).toMatch(/^\//);
            if (/\.\w+$/.test(url)) return expectFile(request, url);
            expect(PATHS, `${url} on ${on} is not a page`).toContain(url);
        });
    }
});

// The text of a link shows its correct address.
test("links go where they say on every page", async ({ page }) => {
    test.setTimeout(180_000);
    for (const path of PATHS) {
        await open(page, path);
        const links = await page.locator("a").evaluateAll((as) => as.map((a) => ({
            text: (a.textContent ?? "").trim(), href: a.getAttribute("href")!,
        })));
        const project = PROJECTS.find((p) => path === `/projects/${p.id}`);
        for (const { text, href } of links) {
            const where = `"${text}" on ${path}`;
            if (text === "Resume") expect(href, where).toBe("/resume.pdf");
            if (text === "Email" || text === EMAIL) expect(href, where).toBe(`mailto:${EMAIL}`);
            if (text === "LinkedIn") expect(href, where).toBe(LINKEDIN);
            if (text === "Back to the rack") expect(href, where).toBe("/");
            if (text === "Quick view") expect(href, where).toBe("/quick");
            if (text === "GitHub" && path !== "/quick") expect(href, where).toBe(project?.github ?? GITHUB);
            if (text === "Live site" && project) expect(href, where).toBe(project.live);
        }
    }
});

test("quick view: each project's own links are right", async ({ page }) => {
    await open(page, "/quick");
    const items = page.locator("section").filter({ has: page.getByRole("heading", { name: "Projects" }) }).locator("li");
    await expect(items).toHaveCount(PROJECTS.length);
    for (const p of PROJECTS) {
        const item = items.filter({ has: page.locator("b", { hasText: new RegExp(`^${p.name}$`) }) });
        await expect(item.getByRole("link", { name: "Write-up" })).toHaveAttribute("href", `/projects/${p.id}`);
        for (const [label, url] of [["GitHub", p.github], ["Live site", p.live]] as const) {
            const link = item.getByRole("link", { name: label });
            if (url) await expect(link).toHaveAttribute("href", url);
            else await expect(link).toHaveCount(0);
        }
    }
});

for (const p of PROJECTS) {
    test(`clicking ${p.name} on the home page opens its write-up`, async ({ page }) => {
        await open(page, "/");
        // Go there as a visitor does: the switch brings the shelf into view.
        await page.locator(`.port[data-port="${p.id}"]`).press("Enter");
        const name = page.locator(`.panel li[data-name="${p.id}"] a b`);
        await expect(name).toHaveText(p.name);
        await name.click();
        await expect(page).toHaveURL(`/projects/${p.id}`);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.name);
    });
}

test("previous and next go round every write-up", async ({ page }) => {
    await open(page, `/projects/${PROJECTS[0].id}`);
    for (let i = 1; i <= PROJECTS.length; i++) {
        await page.locator(".wu-foot a").filter({ hasText: "Next" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(PROJECTS[i % PROJECTS.length].name);
    }
    await page.locator(".wu-foot a").filter({ hasText: "Previous" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(PROJECTS.at(-1)!.name);
});

test("the switch buttons take you to their section", async ({ page }) => {
    await open(page, "/");
    for (const [label, panel] of [["Tokens", "projects"], ["Music", "builds"], ["Contact", "contact"]]) {
        await page.getByRole("button", { name: "Go to Home", exact: true }).press("Enter");
        await page.waitForFunction(() => scrollY < 5);
        await page.waitForTimeout(1500);
        await page.getByRole("button", { name: `Go to ${label}`, exact: true }).press("Enter");
        await expect(page.locator(`[data-panel="${panel}"]`)).toHaveClass(/is-open/, { timeout: 10_000 });
    }
});

test("the sitemap lists exactly the real pages", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    const listed = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].replace(SITE, ""));
    expect(listed.sort()).toEqual([...PATHS].sort());
});

test("files that browsers and search engines ask for exist", async ({ request }) => {
    for (const f of ["/robots.txt", "/sitemap.xml", "/og.jpg", "/favicon.svg", "/favicon-32.png", "/favicon-96.png", "/apple-touch-icon.png"])
        await expectFile(request, f);
});
