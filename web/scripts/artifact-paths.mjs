// The last step of `npm run build:artifact`, which makes a private copy of the site for a
// claude.ai artifact.
//
// That copy has no server root. Thus this script makes the "/media/..." paths relative. It also
// adds a description and removes the files that the artifact cannot contain.
import { readdir, readFile, rm, writeFile } from "node:fs/promises";

const OUT = "dist-artifact";
for (const f of await readdir(`${OUT}/assets`)) {
    if (!f.endsWith(".js")) continue;
    const path = `${OUT}/assets/${f}`;
    await writeFile(path, (await readFile(path, "utf8")).replaceAll('"/media/', '"./media/').replaceAll("`/media/", "`./media/"));
}
const page = `${OUT}/index.html`;
const about = "A personal portfolio site for Jason Chigabatia. Giant letters spell the name and a drawn server rack pushes through the middle. Scroll to go down the rack, point at a drive to see a project, open its write-up, or push a fader on the mixer to change the page color.";
await writeFile(page, (await readFile(page, "utf8")).replace("</title>", `</title>\n  <meta name="claude:search" content="${about}" />`));
for (const f of ["resume.pdf", "robots.txt", "sitemap.xml", "og.jpg"]) await rm(`${OUT}/${f}`, { force: true });
