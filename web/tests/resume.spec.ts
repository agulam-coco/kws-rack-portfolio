import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { EMAIL, GITHUB, LINKEDIN, SITE } from "./expected";
import { expect, expectFile, open, test } from "./helpers";

/** Reads the text and the links of a PDF. */
async function read(bytes: Buffer) {
    const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
    let text = "";
    const links: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n);
        text += (await page.getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ");
        for (const a of await page.getAnnotations()) if (a.url) links.push(a.url);
    }
    return { pages: pdf.numPages, text, links };
}

test("the resume is a readable PDF that is yours", async ({ request }) => {
    await expectFile(request, "/resume.pdf");
    const { pages, text, links } = await read(await (await request.get("/resume.pdf")).body());
    expect(pages).toBeGreaterThan(0);
    for (const word of [/jason\s+chigabatia/i, /education/i, /experience/i, /grinnell/i]) expect(text).toMatch(word);
    expect(text).toContain(EMAIL);
    // The links in the PDF. If a new resume has different links, change this list.
    expect(links.sort()).toEqual([
        "tel:+15188454333", `mailto:${EMAIL}`, `${SITE}/`, LINKEDIN, GITHUB, `${GITHUB}/watch-my-tokens`, `${GITHUB}/fissure`,
    ].sort());
});

for (const path of ["/", "/quick"]) {
    test(`the Resume link on ${path} opens the PDF in a new tab`, async ({ page, request }) => {
        await open(page, path);
        const link = page.getByRole("link", { name: "Resume", exact: true }).first();
        await expect(link).toHaveAttribute("target", "_blank");
        await expectFile(request, (await link.getAttribute("href"))!);
    });
}
