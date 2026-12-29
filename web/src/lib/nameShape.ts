import { glyphs } from "../data/nameGlyphs.generated";

/**
 * Draws capital letters at any width.
 *
 * Each outline is a blend of the narrowest and the widest cut of the font. Thus the strokes keep
 * their correct thickness when a word becomes narrow.
 */

type Cut = { min: number; max: number };
/** Finds the left and right limits of an outline. The even items in `pts` are the x values. */
const extent = (pts: number[]): Cut => {
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { min = Math.min(min, pts[i]); max = Math.max(max, pts[i]); }
    return { min, max };
};

/** The limits of each letter at the narrowest cut (`n`) and at the widest cut (`w`). */
const extents = Object.fromEntries(Object.entries(glyphs).map(([ch, g]) => [ch, { n: extent(g.n), w: extent(g.w) }]));

/** The number of points that each path command uses. */
const COUNT: Record<string, number> = { M: 1, L: 1, Q: 2, C: 3, Z: 0 };
const T_MIN = -0.12, T_MAX = 1.3; // small steps past the two cuts still look correct
/** Returns the value between `a` and `b` at `t`. */
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Returns the space between two letters, in thousandths of the letter height. */
export const gapBetween = (a: string, b: string) => (a === "A" || b === "A" ? 16 : 40);

/** Returns the width of a word at stretch `t`, in thousandths of the letter height. */
function widthAt(word: string, t: number) {
    let w = 0;
    [...word].forEach((ch, i) => {
        const e = extents[ch];
        w += mix(e.n.max - e.n.min, e.w.max - e.w.min, t);
        if (i) w += gapBetween(word[i - 1], ch);
    });
    return w;
}

/**
 * Returns the width of a word when it has the same stretch as the full row, in px.
 *
 * @param word - The part of the row to measure.
 * @param row - All the letters of the row.
 * @param rowWidth - The width of the row, in px.
 * @param cap - The letter height, in px.
 */
export function shareOf(word: string, row: string, rowWidth: number, cap: number) {
    const t = stretchFor(row, rowWidth, cap);
    return (widthAt(word, t) / widthAt(row, t)) * rowWidth;
}

/**
 * Returns the largest letter height at which all the rows fit in `rowWidth`. The letters do not
 * become narrower than the narrowest cut of the font.
 */
export const tallestCap = (rows: string[], rowWidth: number) =>
    Math.min(...rows.map((r) => (rowWidth * 1000) / widthAt(r, 0)));

/** Finds the stretch that makes a word `width` px wide: 0 is the narrowest cut, 1 is the widest. */
function stretchFor(word: string, width: number, cap: number) {
    const target = (width * 1000) / cap, a = widthAt(word, 0), b = widthAt(word, 1);
    return Math.max(T_MIN, Math.min(T_MAX, (target - a) / (b - a)));
}

/**
 * Returns the SVG path of a word.
 *
 * @param word - Capital letters that are in the generated data.
 * @param x - The left side, in px.
 * @param y - The top, in px.
 * @param width - The width, in px.
 * @param cap - The letter height, in px.
 */
export function wordPath(word: string, x: number, y: number, width: number, cap: number) {
    const t = stretchFor(word, width, cap);
    const k = cap / 1000;
    const kx = width / widthAt(word, t); // equal to k, unless the stretch is at its limit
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
