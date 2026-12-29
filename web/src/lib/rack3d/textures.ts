import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

// The surfaces of my real rack. The code paints them, so there is no download. One tile is TILE
// rack pixels wide.
const SIZE = 256;
const TILE = 96;

/**
 * Returns a random number function that always gives the same sequence. Thus the marks are the
 * same on each visit.
 */
function noise(seed: number) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** Makes a texture that repeats. Set `color` to true for a texture that contains colors. */
function paint(draw: (g: CanvasRenderingContext2D, rnd: () => number) => void, color = false) {
    const c = document.createElement("canvas");
    c.width = c.height = SIZE;
    draw(c.getContext("2d")!, noise(7));
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(1 / TILE, 1 / TILE); // the coordinates of the plates are in rack pixels
    t.anisotropy = 4;
    if (color) t.colorSpace = SRGBColorSpace;
    return t;
}

/** Paints `n` gray dots in random positions. */
function speckle(g: CanvasRenderingContext2D, rnd: () => number, n: number, spread: number, size: number) {
    for (let i = 0; i < n; i++) {
        const v = Math.round(128 + (rnd() - 0.5) * spread);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(rnd() * SIZE, rnd() * SIZE, size, size);
    }
}

/** The thin horizontal lines of 3D-printed plastic (PLA). */
export const layerLines = () => paint((g, rnd) => {
    for (let y = 0; y < SIZE; y++) {
        const v = Math.round(128 + Math.sin((y / 6) * Math.PI * 2) * 60 + (rnd() - 0.5) * 24);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, y, SIZE, 1);
    }
});

/** The fine grain of black plastic and cable jackets. */
export const grain = () => paint((g, rnd) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, SIZE, SIZE);
    speckle(g, rnd, 9000, 190, 2);
});

/** Light dust and scratches. The scene multiplies them by the color of the surface. */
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

/** The cloth on the front of the amplifier. */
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
