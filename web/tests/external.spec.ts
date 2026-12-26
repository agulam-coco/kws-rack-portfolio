import { PATHS, SITE } from "./expected";
import { addresses, expect, open, test } from "./helpers";

// LinkedIn and some others turn away anything that isn't a person. That says
// nothing about the link, so it's reported as a warning.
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
        if (BLOCKED.includes(status)) {
            test.info().annotations.push({ type: "not checked", description: `${url} refused the robot (${status})` });
            console.warn(`NOT CHECKED (${status}): ${url}`);
        } else expect.soft(status > 0 && status < 400, `${url} -> ${status || problem}`).toBe(true);
    }
});
