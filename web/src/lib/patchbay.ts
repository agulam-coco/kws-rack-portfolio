// The movement of the 3D boot screen: a switch, a brush panel below it, and short patch cables.
//
// Each cable comes through the bristles, moves up and goes into its port. The bristles move apart
// and then spring back. A cable is a chain of points (Verlet integration: each point keeps its
// last position, and the difference is its speed). Gravity, stiffness and a small shock at the
// end act on the points.
//
// `patchbay-parts.ts` makes the objects that you see.

import { bay } from "./patchbay-parts";

const TRAVEL = 1.0; // s from the brush into the port
const STEP = 1 / 120; // s for each physics step
const GRAVITY = 1500; // drawing units per second squared

// Sizes are in drawing units. The switch is 400 units wide. y goes down, and z comes toward you.

/** Returns the x position of a port. */
const PORT_X = (i: number) => 46 + i * 44;
const SLOT = 238; // middle of the brush slot that the cables come out of
const SEAT = 100; // position of the plug boot when the plug is fully in
const BOOT = 34; // length of the boot
const HAIR = 2.2; // space between bristles
const N = 36; // number of points in a cable
const RELAX = 60; // physics steps that a new cable gets, out of view, to come to rest

/** A position. z comes out of the screen, toward you. */
type V = { x: number; y: number; z: number };
/** A point of a cable, with its last position (px, py, pz). */
type Pt = V & { px: number; py: number; pz: number };

/**
 * One bristle.
 *
 * - `x`, `up`: its position, and true if it is in the upper row.
 * - `lean`, `len`: its rest angle and its length.
 * - `dx`, `vx`: the distance that its tip moves to the side, and the speed.
 * - `lift`, `vl`: the distance that its tip moves with the cable, and the speed.
 */
export type Hair = { x: number; up: boolean; lean: number; len: number; dx: number; vx: number; lift: number; vl: number };

/**
 * One cable.
 *
 * - `i`: the port number, from 0.
 * - `at`: the time at which it starts to move.
 * - `points`, `seg`: its points, and the distance between two points.
 * - `clicked`: the time at which the plug went in, or 0.
 * - `tip`, `dir`: the position and the direction of the plug.
 * - `lean`: the amount that it bends to one side.
 */
export type Cable = { i: number; at: number; points: Pt[]; seg: number; clicked: number; tip: V; dir: V; lean: number };

/** Keeps `v` between 0 and 1. */
const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Changes a linear 0-to-1 value into one with a slow start and a slow end. */
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Returns the value between `a` and `b` at `t`. */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Starts the 3D boot screen.
 *
 * @param canvas - The canvas to draw on.
 * @param still - True to show the cables in position, without movement.
 * @param onFirstFrame - Called one time, when the first frame shows.
 * @returns `plug` to send cables up, and `stop` to remove the scene.
 */
export function patchbay(canvas: HTMLCanvasElement, still: boolean, onFirstFrame: () => void) {
    const view = bay(canvas, still);
    const cables: Cable[] = [];
    // time: the physics clock, in s. last: the time of the last frame, in ms. owed: the time that
    // the physics must still calculate. frame: the id of the next frame.
    let time = 0, last = 0, owed = 0, frame = 0;

    // ---------- physics ----------
    /**
     * Returns the x position where a cable comes through the brush. It is a small distance to one
     * side of the port.
     */
    const through = (c: Cable) => PORT_X(c.i) - c.lean * 6;
    /**
     * Returns the position of the far end of a cable. It is out of view below the slot, and
     * always below the plug boot.
     */
    const anchor = (c: Cable): V => ({ x: through(c), y: Math.max(SLOT + 22, c.tip.y + BOOT + 20), z: -22 });

    /**
     * Returns the route of a plug: up through the brush, out toward you, and into the jack from
     * below. The route always goes up, so the cable never folds.
     */
    const route = (c: Cable): V[] => {
        const x = PORT_X(c.i), a = through(c);
        return [
            { x: a, y: SLOT + 48, z: -30 },
            { x: a, y: SLOT + 2, z: -3 },
            { x: a, y: 206, z: 46 },
            { x: x - c.lean * 4, y: 164, z: 92 },
            { x, y: 134, z: 46 },
            { x, y: SEAT, z: 9 },
        ];
    };

    /** Returns the position on the route at `t` (0 to 1), on a smooth Catmull-Rom curve. */
    const tipAt = (c: Cable, t: number): V => {
        const r = route(c), last = r.length - 1;
        const f = clamp(t) * last, i = Math.min(last - 1, Math.floor(f)), k = f - i;
        const a = r[Math.max(0, i - 1)], b = r[i], d = r[i + 1], e = r[Math.min(last, i + 2)];
        // The Catmull-Rom formula for one axis.
        const at = (p: number, q: number, v: number, w: number) =>
            0.5 * (2 * q + (v - p) * k + (2 * p - 5 * q + 4 * v - w) * k * k + (3 * q - p - 3 * v + w) * k * k * k);
        return { x: at(a.x, b.x, d.x, e.x), y: at(a.y, b.y, d.y, e.y), z: at(a.z, b.z, d.z, e.z) };
    };

    /** Returns the direction of the plug: along its route, and then straight up into the jack. */
    const heading = (c: Cable, t: number): V => {
        const a = tipAt(c, t - 0.02), b = tipAt(c, t + 0.02);
        const up = smooth(clamp((t - 0.74) / 0.16));
        const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
        const n = Math.hypot(d.x, d.y, d.z) || 1;
        const h = { x: lerp(d.x / n, 0, up), y: lerp(d.y / n, -0.86, up), z: lerp(d.z / n, -0.5, up) };
        // A plug never points directly at you, so you always see its side.
        h.z = Math.min(h.z, 0.3);
        h.y = Math.min(h.y, -0.9);
        const m = Math.hypot(h.x, h.y, h.z) || 1;
        return { x: h.x / m, y: h.y / m, z: h.z / m };
    };

    /**
     * Changes the time into the position on the route. The plug moves smoothly at first. Its
     * speed increases at the end, when it goes into the jack.
     */
    const flown = (t: number) => (t < 0.8 ? 0.833 * smooth(t / 0.8) * 0.5 + 0.833 * (t / 0.8) * 0.5 : 0.833 + 0.167 * ((t - 0.8) / 0.2) ** 2);

    /**
     * Returns the rest shape of a cable: almost straight up, with a curve toward you. The result
     * is a function that gives the position at `k` (0 at the plug, 1 at the far end).
     */
    const coil = (c: Cable, from: V) => {
        const a = anchor(c), x = PORT_X(c.i);
        const h = Math.max(0, a.y - from.y), out = clamp(h / 110);
        const b = { x, y: from.y + h * 0.36, z: from.z + 34 * out }, d = { x: a.x, y: a.y - h * 0.3, z: (36 + c.lean * 8) * out };
        return (k: number): V => {
            const w = [(1 - k) ** 3, 3 * k * (1 - k) ** 2, 3 * k * k * (1 - k), k ** 3];
            return {
                x: w[0] * from.x + w[1] * b.x + w[2] * d.x + w[3] * a.x,
                y: w[0] * from.y + w[1] * b.y + w[2] * d.y + w[3] * a.y,
                z: w[0] * from.z + w[1] * b.z + w[2] * d.z + w[3] * a.z,
            };
        };
    };

    /** Adds the cable for port `i`. */
    function add(i: number) {
        const lean = 0.9 + ((i * 37) % 10) / 50; // all the cables bend to the same side, so they stay side by side
        const c: Cable = { i, at: time, points: [], seg: 1, clicked: 0, tip: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 1, z: 0 }, lean };
        c.tip = tipAt(c, 0);
        c.dir = heading(c, 0);
        const a = anchor(c);
        for (let n = 0; n < N; n++) {
            const k = n / (N - 1);
            const x = lerp(c.tip.x, a.x, k), y = lerp(c.tip.y, a.y, k) + Math.sin(k * Math.PI) * 30, z = lerp(c.tip.z, a.z, k);
            c.points.push({ x, y, z, px: x, py: y, pz: z });
        }
        // The first shape is only an estimate. When the physics makes it tight, the middle moves
        // past the brush for one frame. Thus the physics runs here, before the first draw. The
        // clock stops, so the plug does not move while the cable comes to rest.
        for (let n = 0; n < RELAX; n++) step(c);
        for (const p of c.points) { p.px = p.x; p.py = p.y; p.pz = p.z; }
        cables.push(c);
    }

    /** Moves one cable by one physics step. */
    function step(c: Cable) {
        const t = flown(clamp((time - c.at) / TRAVEL));
        c.tip = tipAt(c, t);
        c.dir = heading(c, t);
        const a = anchor(c), p = c.points, d = c.dir;
        const end = { x: c.tip.x - d.x * (BOOT - 2), y: c.tip.y - d.y * (BOOT - 2), z: c.tip.z - d.z * (BOOT - 2) };
        // More cable comes through the brush as the plug goes up. `loop` is the length of the
        // rest shape.
        const shape = coil(c, end);
        let loop = 0;
        for (let n = 1, q = shape(0); n <= 16; n++) {
            const r = shape(n / 16);
            loop += Math.hypot(r.x - q.x, r.y - q.y, r.z - q.z);
            q = r;
        }
        c.seg = Math.max(loop, Math.hypot(a.x - end.x, a.y - end.y, a.z - end.z)) / (N - 1);
        // The force that pulls the cable to its rest shape. It increases near the port.
        const memory = 0.004 + 0.02 * smooth(clamp((t - 0.55) / 0.45));

        for (let n = 2; n < N - 1; n++) {
            const q = p[n], k = n / (N - 1);
            const vx = (q.x - q.px) * 0.975, vy = (q.y - q.py) * 0.975, vz = (q.z - q.pz) * 0.975;
            q.px = q.x; q.py = q.y; q.pz = q.z;
            q.x += vx;
            q.y += vy + GRAVITY * STEP * STEP;
            q.z += vz;
            // Pull the point to its rest position.
            const to = shape(k);
            q.x += (to.x - q.x) * memory;
            q.y += (to.y - q.y) * memory;
            q.z += (to.z - q.z) * memory;
        }
        if (t > 0.999 && !c.clicked) {
            c.clicked = time;
            // The shock goes down the cable when the plug goes in.
            for (let n = 3; n < N / 2; n++) {
                const jolt = Math.sin((n / (N / 2)) * Math.PI);
                p[n].px -= c.lean * 0.9 * jolt;
                p[n].pz -= 2.2 * jolt;
            }
        }
        /**
         * Holds the ends. The first two points are fixed, so the cable comes straight out of the
         * boot.
         */
        const pin = () => {
            Object.assign(p[0], end);
            p[1].x = end.x - d.x * c.seg; p[1].y = end.y - d.y * c.seg; p[1].z = end.z - d.z * c.seg;
            Object.assign(p[N - 1], a);
        };
        /**
         * Moves two points nearer to the distance `rest`. `stiff` is the part of the error to
         * correct.
         */
        const keep = (i: number, j: number, rest: number, stiff: number) => {
            const q = p[i], r = p[j];
            const dx = r.x - q.x, dy = r.y - q.y, dz = r.z - q.z, dist = Math.hypot(dx, dy, dz) || 1;
            const f = ((dist - rest) / dist) * 0.5 * stiff;
            q.x += dx * f; q.y += dy * f; q.z += dz * f;
            r.x -= dx * f; r.y -= dy * f; r.z -= dz * f;
        };
        /** Removes small bends, because a stiff cable has none. The large movement stays. */
        const ripple = () => {
            for (let n = 2; n < N - 1; n++) {
                const q = p[n], a0 = p[n - 1], b0 = p[n + 1];
                const x = ((a0.x + b0.x) / 2 - q.x) * 0.5, y = ((a0.y + b0.y) / 2 - q.y) * 0.5, z = ((a0.z + b0.z) / 2 - q.z) * 0.5;
                q.x += x; q.y += y; q.z += z;
                q.px += x; q.py += y; q.pz += z; // a move of the last position adds no speed
            }
        };
        for (let pass = 0; pass < 14; pass++) {
            pin();
            for (let n = 0; n < N - 1; n++) keep(n, n + 1, c.seg, 1);
            for (let n = 0; n < N - 2; n++) keep(n, n + 2, c.seg * 2, 0.45); // stiffness
            for (let n = 0; n < N - 6; n += 2) keep(n, n + 6, c.seg * 5.8, 0.035);
            // Keep the points in front of the switch.
            for (let n = 2; n < N - 1; n++) {
                const q = p[n];
                if (q.y < 150 && q.z < 6) q.z = 6;
                if (q.y > SLOT + 24) q.y = SLOT + 24; // the cable never hangs below the brush panel
                // Below the slot, the cable is behind the brush panel.
                if (q.y > SLOT + 8) q.z = Math.min(q.z, -18);
                else if (q.y > SLOT - 6) q.z = Math.min(q.z, 4);
            }
        }
        for (let n = 0; n < 12; n++) ripple();
        pin();
    }

    /** Puts a cable in its last position, without movement. */
    const settle = (c: Cable) => {
        c.at = time - TRAVEL;
        c.clicked = time - 5;
        for (let n = 0; n < 420; n++) { step(c); sway(); }
    };

    // ---------- the brush ----------
    // Two rows of bristles meet in the middle of the slot. The angles and the lengths look
    // random, but they are always the same.
    const hairs: Hair[] = [];
    for (let x = 23, n = 0; x <= 377; x += HAIR, n++)
        for (const up of [false, true])
            hairs.push({ x, up, lean: (((n * 37 + (up ? 11 : 0)) % 13) - 6) * 0.28, len: 11 + ((n * 53 + (up ? 5 : 0)) % 7) * 0.45, dx: 0, vx: 0, lift: 0, vl: 0 });

    /** Finds what is in the slot now: its position, its half width, and if it moves up. */
    function inSlot() {
        return cables.map((c) => {
            const t = time - c.at;
            const plugHere = c.tip.y - 18 < SLOT + 8 && c.tip.y + BOOT > SLOT - 8;
            const near = c.points.reduce((a, b) => (Math.abs(b.y - SLOT) < Math.abs(a.y - SLOT) ? b : a));
            return { x: plugHere ? c.tip.x : near.x, half: plugHere ? 17 : 8.5, rising: plugHere && t < TRAVEL ? 1 : 0, there: c.tip.y - 18 < SLOT + 6 };
        }).filter((q) => q.there);
    }

    /** Moves all the bristles by one physics step. */
    function sway() {
        const here = inSlot();
        for (const h of hairs) {
            let push = 0, lift = 0;
            for (const q of here) {
                const d = h.x - q.x, over = q.half - Math.abs(d);
                if (over <= -5) continue;
                // The object pushes the bristles to the side. The adjacent bristles move with
                // them.
                const amount = clamp((over + 5) / (q.half + 5));
                push += (d < 0 ? -1 : 1) * Math.max(0, over + 2.5) * (h.up ? 0.95 : 0.55);
                lift += q.rising * amount * (h.up ? 9 : 3);
            }
            // These are springs with little damping, so they shake before they come to rest.
            h.vx += ((push - h.dx) * 700 - h.vx * 9) * STEP;
            h.dx += h.vx * STEP;
            h.vl += ((lift - h.lift) * 500 - h.vl * 8) * STEP;
            h.lift += h.vl * STEP;
        }
    }

    /**
     * Draws one frame. It writes the number of ports that have light to `data-lit`, for the
     * tests.
     */
    const draw = () => {
        const lit = view.draw(time, cables, hairs);
        if (canvas.dataset.lit !== String(lit)) canvas.dataset.lit = String(lit);
    };

    /** Runs for each frame of the browser. */
    const tick = (now: number) => {
        // After a slow frame or a hidden tab, calculate 0.1 s at most.
        const gap = last ? now - last : 0;
        owed = Math.min(0.1, owed + gap / 1000);
        last = now;
        while (owed >= STEP) {
            owed -= STEP;
            time += STEP;
            cables.forEach(step);
            sway();
        }
        draw();
        // Remove the still picture in the same frame, so that you never see the two together.
        onFirstFrame();
        onFirstFrame = () => { };
        frame = requestAnimationFrame(tick);
    };

    /** Adjusts the view to the window. */
    const resize = () => view.resize();
    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(tick);

    return {
        /** Sends cables up until `count` ports have a cable. */
        plug(count: number) {
            while (cables.length < count) {
                add(cables.length);
                if (still) settle(cables[cables.length - 1]);
            }
        },
        /** Stops the drawing and releases the memory. */
        stop() {
            cancelAnimationFrame(frame);
            window.removeEventListener("resize", resize);
            view.dispose();
        },
    };
}
