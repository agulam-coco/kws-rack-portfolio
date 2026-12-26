import { glyphs } from "../data/nameGlyphs.generated";

// Draws a run of capitals at any width. The outlines are blended between the
// narrowest and widest cuts of the font, so strokes stay even as it squeezes.

type Cut = { min: number; max: number };
const extent = (pts: number[]): Cut => {
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { min = Math.min(min, pts[i]); max = Math.max(max, pts[i]); }
    return { min, max };
};
const extents = Object.fromEntries(Object.entries(glyphs).map(([ch, g]) => [ch, { n: extent(g.n), w: extent(g.w) }]));

const COUNT: Record<string, number> = { M: 1, L: 1, Q: 2, C: 3, Z: 0 };
const T_MIN = -0.12, T_MAX = 1.3; // a little past both cuts still looks right
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// space between two letters, in thousandths of the letter height
export const gapBetween = (a: string, b: string) => (a === "A" || b === "A" ? 16 : 40);

function widthAt(word: string, t: number) {
    let w = 0;
    [...word].forEach((ch, i) => {
        const e = extents[ch];
        w += mix(e.n.max - e.n.min, e.w.max - e.w.min, t);
        if (i) w += gapBetween(word[i - 1], ch);
    });
    return w;
}

// natural width of a word when it shares one stretch with a longer row
export function shareOf(word: string, row: string, rowWidth: number, cap: number) {
    const t = stretchFor(row, rowWidth, cap);
    return (widthAt(word, t) / widthAt(row, t)) * rowWidth;
}

// the tallest letters that still fit `rowWidth` without going past the font's narrowest cut
export const tallestCap = (rows: string[], rowWidth: number) =>
    Math.min(...rows.map((r) => (rowWidth * 1000) / widthAt(r, 0)));

function stretchFor(word: string, width: number, cap: number) {
    const target = (width * 1000) / cap, a = widthAt(word, 0), b = widthAt(word, 1);
    return Math.max(T_MIN, Math.min(T_MAX, (target - a) / (b - a)));
}

// path data for `word`, `width` px wide and `cap` px tall, top left at x, y
export function wordPath(word: string, x: number, y: number, width: number, cap: number) {
    const t = stretchFor(word, width, cap);
    const k = cap / 1000;
    const kx = width / widthAt(word, t); // equals k unless the stretch hit its limit
    let d = "", pen = 0;
    [...word].forEach((ch, i) => {
        const g = glyphs[ch], e = extents[ch];
        if (i) pen += gapBetween(word[i - 1], ch);
        const left = mix(e.n.min, e.w.min, t);
        let p = 0;
        for (const c of g.c) {
            d += c;
            for (let j = 0; j < COUNT[c]; j++, p += 2) {
                const px = x + (pen + mix(g.n[p], g.w[p], t) - left) * kx;
                const py = y + mix(g.n[p + 1], g.w[p + 1], t) * k;
                d += `${px.toFixed(1)} ${py.toFixed(1)} `;
            }
        }
        pen += mix(e.n.max - e.n.min, e.w.max - e.w.min, t);
    });
    return d;
}
