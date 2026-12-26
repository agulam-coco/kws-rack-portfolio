import { PATHS, SITE } from "./expected";
import { addresses, expect, open, test } from "./helpers";

// Fails on a link that is wrong: the page is gone (404, 410) or the domain
// doesn't exist. A site that turns robots away, or is down or unreachable from
// GitHub right now, says nothing about the link, so that's only a warning.
const BLOCKED = [401, 403, 429, 999];

test("links to other sites still answer", async ({ page, request }) => {
    test.setTimeout(300_000);
    const links = new Set<string>();
    for (const path of PATHS) {
        await open(page, path);
        for (const a of await addresses(page)) if (a.startsWith("http") && !a.startsWith(SITE)) links.add(a);
    }
    // links inside the resume that no page has
    links.add("https://github.com/agulam-coco/fissure");
    for (const url of links) {
        let status = 0, problem = "";
        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                status = (await request.get(url, { timeout: 20_000 })).status();
                if (status < 400 || status === 404 || status === 410) break;
            } catch (e) { status = 0; problem = String(e).split("\n")[0]; }
        }
        const unreachable = status >= 500 || (status === 0 && !/ENOTFOUND/.test(problem));
        if (BLOCKED.includes(status) || unreachable) {
            const why = `NOT CHECKED: ${url} -> ${status || problem}`;
            test.info().annotations.push({ type: "not checked", description: why });
            // shows as a yellow warning on the GitHub run
            console.log(process.env.CI ? `::warning title=Link not checked::${why}` : why);
        } else expect.soft(status > 0 && status < 400, `${url} -> ${status || problem}`).toBe(true);
    }
});
