// Makes the still picture of the empty switch (public/boot-bay.webp) from the real 3D scene. Run
// it again after you change the switch or the panel:
//
// 1. `npm run build && npx vite preview --port 4173 &`
// 2. `node scripts/boot-picture.mjs`
//
// It needs ffmpeg.
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const png = "public/boot-bay.png";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
// Stop the timer of the first cable. The time (320) must be the same as STEP_MS in Loader.tsx.
await page.addInitScript(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = (fn, ms, ...rest) => (ms === 320 ? 0 : wait(fn, ms, ...rest));
});
await page.goto("http://localhost:4173/");
await page.locator(".loader canvas[data-lit]").waitFor();
await page.addStyleTag({ content: "html, body, .loader { background: transparent !important } body > * :not(.loader, .loader *):not(:has(.loader)) { visibility: hidden !important }" });
await page.waitForTimeout(500);
// 440 x 300 drawing units around the center of the view, at 1.9 pixels each.
await page.screenshot({ path: png, omitBackground: true, clip: { x: 82, y: 91, width: 836, height: 570 } });
await browser.close();
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-c:v", "libwebp", "-quality", "82", "public/boot-bay.webp"]);
rmSync(png);
