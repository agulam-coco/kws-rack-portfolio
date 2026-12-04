// Saves a sharp picture of the HTML rack, used during the intro push-in.
//
// Scaling the live rack every frame freezes the intro, so the push-in moves
// this picture instead (the GPU scales images for free). It's the real rack,
// lit the way the intro lights it, so the switch to the live rack at the end
// can't be seen.
//
// Rerun whenever the rack changes:  npm run snapshot
import { chromium } from "playwright";
import { createServer } from "vite";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { LOOK_ROOM } from "../src/data/look.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = `${ROOT}public/media/room/rack-snap.webp`;
const MAP = `${ROOT}src/data/rackSnap.generated.ts`;

const W = 1440, H = 900;  // the window the camera framing is taken from
const DPR = 2;            // pixel density of the picture at that framing
const TALL = 4000;        // then the window grows so the whole rack fits
const PAD = 40;           // room for shadows that spill past the elements
const QUALITY = 0.85;

const server = await createServer({ root: ROOT, logLevel: "error", server: { port: 5199 } });
await server.listen();
const url = `http://localhost:${server.config.server.port}/`;

const browser = await chromium.launch();
try {
    const page = await browser.newPage({
        viewport: { width: W, height: H }, deviceScaleFactor: DPR, reducedMotion: "no-preference",
    });
    // skip the intro so the camera sits exactly where the intro ends
    await page.addInitScript(() => {
        localStorage.setItem("rack-intro-seen", "1");
        Object.assign(window, { __rackSnapshot: true }); // NowDisplay leaves the screen blank
    });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForSelector(".loader.is-done");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);

    const { cam, top } = await page.evaluate(() => ({
        cam: getComputedStyle(document.querySelector(".camera")!).transform,
        top: document.querySelector(".rack")!.getBoundingClientRect().top,
    }));
    // the top of the rack can sit above the window. Shift the camera and the
    // perspective point by the same amount: the picture comes out identical.
    const dy = Math.max(0, PAD - top + 80);

    await page.addStyleTag({
        content: `
        .room, .hud, .grain, .loader, .rack-snap, .viewport::after { display: none !important; }
        html, body, .scene, .viewport { background: transparent !important; }
        .camera { transform: translateY(${dy}px) ${cam === "none" ? "" : cam} !important; }
        .tilt { transform: none !important; }
        .viewport { perspective-origin: 50% ${H * 0.2 + dy}px !important; }
        .rack { opacity: 1 !important; visibility: visible !important; }
        .rack-grade { opacity: ${LOOK_ROOM["--grade"]} !important; }
        .rack-light, .rack-rim { opacity: ${LOOK_ROOM["--lamp"]} !important; }
        *, *::before, *::after { animation: none !important; transition: none !important; }
        `,
    });
    await page.setViewportSize({ width: W, height: TALL });
    await page.waitForTimeout(800);

    const box = await page.evaluate((pad) => {
        const rack = document.querySelector<HTMLElement>(".rack")!;
        const r = rack.getBoundingClientRect();
        let [l, t, rt, b] = [r.left, r.top, r.right, r.bottom];
        for (const el of rack.querySelectorAll("*")) {
            const e = el.getBoundingClientRect();
            if (!e.width || !e.height) continue;
            l = Math.min(l, e.left); t = Math.min(t, e.top);
            rt = Math.max(rt, e.right); b = Math.max(b, e.bottom);
        }
        const x = Math.max(0, Math.floor(l - pad)), y = Math.max(0, Math.floor(t - pad));
        const clip = { x, y, width: Math.ceil(rt + pad) - x, height: Math.ceil(b + pad) - y };
        const z = r.width / rack.offsetWidth; // camera zoom
        // where the picture goes, in the rack's own (unzoomed) pixels
        const place = { x: (x - r.left) / z, y: (y - r.top) / z, w: clip.width / z, h: clip.height / z };
        return { clip, place };
    }, PAD);
    if (box.clip.y + box.clip.height > TALL) throw new Error("rack is taller than TALL, raise it");

    const png = await page.screenshot({ clip: box.clip, omitBackground: true });
    // let the browser encode it as WebP (keeps transparency, much smaller than PNG)
    const webp = await page.evaluate(async ([b64, q]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext("2d")!.drawImage(img, 0, 0);
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/webp", q));
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let s = "";
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
    }, [png.toString("base64"), QUALITY] as const);
    const buf = Buffer.from(webp, "base64");
    await writeFile(OUT, buf);

    const r = (n: number) => Math.round(n * 100) / 100;
    await writeFile(
        MAP,
        `// Written by \`npm run snapshot\`. Don't edit by hand.\n` +
        `// Where rack-snap.webp sits, in the rack's own pixels (0,0 = rack's top-left).\n` +
        `export const RACK_SNAP = ${JSON.stringify({ x: r(box.place.x), y: r(box.place.y), w: r(box.place.w), h: r(box.place.h) })};\n`
    );
    console.log(`saved rack-snap.webp (${(buf.length / 1024).toFixed(0)} KB, ${box.clip.width * DPR}x${box.clip.height * DPR})`);
} finally {
    await browser.close();
    await server.close();
}
