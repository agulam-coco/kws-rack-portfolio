import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

// Surfaces copied from my real rack, painted in code so there's nothing to download.
// One texture tile is TILE rack pixels square.
const SIZE = 256;
export const TILE = 96;

// the same "random" every time, so the wear doesn't move between visits
function noise(seed: number) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function paint(draw: (g: CanvasRenderingContext2D, rnd: () => number) => void, color = false) {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    draw(c.getContext("2d")!, noise(7));
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1 / TILE, 1 / TILE); // extruded shapes have UVs in rack pixels
    t.anisotropy = 4;
    if (color) t.colorSpace = SRGBColorSpace;
    return t;
}

function speckle(g: CanvasRenderingContext2D, rnd: () => number, n: number, spread: number, size: number) {
    for (let i = 0; i < n; i++) {
        const v = Math.round(128 + (rnd() - 0.5) * spread);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(rnd() * SIZE, rnd() * SIZE, size, size);
    }
}

/** 3D-printed PLA: fine horizontal layer lines. */
export const layerLines = () => paint((g, rnd) => {
    for (let y = 0; y < SIZE; y++) {
        const v = Math.round(128 + Math.sin((y / 6) * Math.PI * 2) * 60 + (rnd() - 0.5) * 24);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, y, SIZE, 1);
    }
});

/** The fine grain on black textured plastic and cable jackets. */
export const grain = () => paint((g, rnd) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, SIZE, SIZE);
    speckle(g, rnd, 9000, 190, 2);
});

/** Faint dust and scuffs, multiplied over a surface's color. */
export const wear = () => paint((g, rnd) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 700; i++) {
        g.fillStyle = `rgba(60,50,40,${rnd() * 0.12})`;
        g.fillRect(rnd() * SIZE, rnd() * SIZE, 1, 1);
    }
    g.lineWidth = 0.6;
    for (let i = 0; i < 9; i++) {
        const x = rnd() * SIZE, y = rnd() * SIZE;
        g.strokeStyle = `rgba(70,60,50,${0.05 + rnd() * 0.06})`;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 12);
        g.stroke();
    }
}, true);

/** Woven grille cloth for the amp. */
export const weave = () => paint((g, rnd) => {
    g.fillStyle = "#a08d62";
    g.fillRect(0, 0, SIZE, SIZE);
    for (let y = 0; y < SIZE; y += 8) {
        for (let x = 0; x < SIZE; x += 8) {
            const across = (x / 8 + y / 8) % 2 === 0;
            g.fillStyle = rnd() > 0.5 ? "#d3bf8f" : "#c4ae7c";
            g.fillRect(x + (across ? 0 : 2), y + (across ? 2 : 0), across ? 8 : 4, across ? 4 : 8);
        }
    }
}, true);
