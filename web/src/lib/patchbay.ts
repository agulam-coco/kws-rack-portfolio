// The boot screen: a switch seen head on with a brush panel under it, and short
// patch cables dressed neatly between the two. Each one pushes up through the
// bristles, which part and spring back,
// swings toward you and up, and plugs in. From the front the bend is nearly
// hidden: you see it as the cable coming closer. Each cable is a rope of points
// in 3D (Verlet integration) with gravity, stiffness and a jolt at the click.

export const PORTS = 8;

const TRAVEL = 0.9;    // s from the brush into the port
const N = 36;          // points in a cable
const STEP = 1 / 120;  // s of physics at a time
const GRAVITY = 1500;

// sizes in drawing units; the switch is 400 wide
const PORT_X = (i: number) => 46 + i * 44;
const PORT_TOP = 76, PORT_H = 34;
const SEAT = 98;       // where a plug's boot starts once it is all the way in
const BOOT = 34;       // boot length
const CORD = 11;       // cable width
const EYE = 430;       // how far away you are: smaller makes near things grow more
const SLOT = 238;      // middle of the brush slot the cables come out of
const HAIR = 1.5;      // space between bristles
const MIDDLE = 180;    // height your eye is level with

type V = { x: number; y: number; z: number }; // z comes out of the screen toward you
type Pt = V & { px: number; py: number; pz: number };
// one bristle: how far its tip is pushed aside (x) and along the cable's way (lift)
type Hair = { x: number; up: boolean; lean: number; len: number; dx: number; vx: number; lift: number; vl: number };
type Cable = { i: number; at: number; points: Pt[]; seg: number; clicked: number; tip: V; dir: V; lean: number };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type RGB = [number, number, number];
const rgb = (hex: string): RGB => {
    const n = parseInt(hex.trim().slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
const depth = (z: number) => EYE / (EYE - z);
const project = (q: V) => {
    const s = depth(q.z);
    return { x: 200 + (q.x - 200) * s, y: MIDDLE + (q.y - MIDDLE) * s, s };
};
const WHITE: RGB = [255, 255, 255], BLACK: RGB = [0, 0, 0];

export function patchbay(canvas: HTMLCanvasElement, still: boolean) {
    const ctx = canvas.getContext("2d")!;
    const style = getComputedStyle(document.documentElement);
    const field = rgb(style.getPropertyValue("--field"));
    const ink = rgb(style.getPropertyValue("--ink"));
    const jacket = mix(field, ink, 0.42); // cables are a deeper shade of the page

    const cables: Cable[] = [];
    let W = 0, H = 0, u = 1, ox = 0, oy = 0, px = 1; // px: screen pixels per drawing unit
    let time = 0, last = 0, owed = 0, frame = 0;

    const resize = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        W = canvas.clientWidth;
        H = canvas.clientHeight;
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        const before = u;
        u = Math.min(W * 0.95, 760) / 400;
        ox = (W - 400 * u) / 2;
        oy = H * 0.47 - 145 * u;
        px = dpr * u;
        ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * ox, dpr * oy);
        // a new size: hang the cables again
        if (cables.length && before !== u) cables.splice(0).forEach((c) => { add(c.i); settle(cables[cables.length - 1]); });
    };

    // ---------- physics ----------
    // where a cable comes through the brush, a little to one side of its port
    const through = (c: Cable) => PORT_X(c.i) - c.lean * 6;
    // the far end is out of sight below the slot, and always below the plug's boot
    const anchor = (c: Cable): V => ({ x: through(c), y: Math.max(SLOT + 18, c.tip.y + BOOT + 16), z: 0 });

    // a plug's way in: up through the brush, out toward you, and into the jack from below.
    // It only ever climbs, so the cable behind it never has to fold.
    const route = (c: Cable): V[] => {
        const x = PORT_X(c.i), a = through(c);
        return [
            { x: a, y: SLOT + 40, z: 0 },
            { x: a, y: SLOT - 8, z: 12 },
            { x: a, y: 198, z: 40 },
            { x: x - c.lean * 3, y: 170, z: 48 },
            { x, y: 144, z: 20 },
            { x, y: SEAT, z: 0 },
        ];
    };

    // a smooth curve through the route (Catmull-Rom), t from 0 to 1
    const tipAt = (c: Cable, t: number): V => {
        const r = route(c), last = r.length - 1;
        const f = clamp(t) * last, i = Math.min(last - 1, Math.floor(f)), k = f - i;
        const a = r[Math.max(0, i - 1)], b = r[i], d = r[i + 1], e = r[Math.min(last, i + 2)];
        const at = (p: number, q: number, v: number, w: number) =>
            0.5 * (2 * q + (v - p) * k + (2 * p - 5 * q + 4 * v - w) * k * k + (3 * q - p - 3 * v + w) * k * k * k);
        return { x: at(a.x, b.x, d.x, e.x), y: at(a.y, b.y, d.y, e.y), z: at(a.z, b.z, d.z, e.z) };
    };

    // which way the plug points: along its flight, then straight up into the jack
    const heading = (c: Cable, t: number): V => {
        const a = tipAt(c, t - 0.02), b = tipAt(c, t + 0.02);
        const up = smooth(clamp((t - 0.74) / 0.16));
        const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
        const n = Math.hypot(d.x, d.y, d.z) || 1;
        const h = { x: lerp(d.x / n, 0, up), y: lerp(d.y / n, -1, up), z: lerp(d.z / n, 0, up) };
        const m = Math.hypot(h.x, h.y, h.z) || 1;
        return { x: h.x / m, y: h.y / m, z: h.z / m };
    };

    // flight time: a steady swing round, then a push that speeds up into the click
    const flown = (t: number) => (t < 0.8 ? 0.833 * smooth(t / 0.8) * 0.5 + 0.833 * (t / 0.8) * 0.5 : 0.833 + 0.167 * ((t - 0.8) / 0.2) ** 2);

    // how a dressed cable wants to sit: nearly straight up, bowed out toward you
    const coil = (c: Cable, from: V) => {
        const a = anchor(c), x = PORT_X(c.i);
        const h = Math.max(0, a.y - from.y), out = clamp(h / 110);
        const b = { x, y: from.y + h * 0.34, z: 26 * out }, d = { x: a.x, y: a.y - h * 0.4, z: (24 + c.lean * 6) * out };
        return (k: number): V => {
            const w = [(1 - k) ** 3, 3 * k * (1 - k) ** 2, 3 * k * k * (1 - k), k ** 3];
            return {
                x: w[0] * from.x + w[1] * b.x + w[2] * d.x + w[3] * a.x,
                y: w[0] * from.y + w[1] * b.y + w[2] * d.y + w[3] * a.y,
                z: w[0] * from.z + w[1] * b.z + w[2] * d.z + w[3] * a.z,
            };
        };
    };

    function add(i: number) {
        const lean = 0.9 + ((i * 37) % 10) / 50; // all dressed the same way, so they run side by side
        const c: Cable = { i, at: time, points: [], seg: 1, clicked: 0, tip: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 1, z: 0 }, lean };
        c.tip = tipAt(c, 0);
        c.dir = heading(c, 0);
        const a = anchor(c);
        for (let n = 0; n < N; n++) {
            const k = n / (N - 1);
            const x = lerp(c.tip.x, a.x, k), y = lerp(c.tip.y, a.y, k) + Math.sin(k * Math.PI) * 30, z = lerp(c.tip.z, a.z, k);
            c.points.push({ x, y, z, px: x, py: y, pz: z });
        }
        cables.push(c);
    }

    function step(c: Cable) {
        const t = flown(clamp((time - c.at) / TRAVEL));
        c.tip = tipAt(c, t);
        c.dir = heading(c, t);
        const a = anchor(c), p = c.points, d = c.dir;
        const end = { x: c.tip.x - d.x * (BOOT - 2), y: c.tip.y - d.y * (BOOT - 2), z: c.tip.z - d.z * (BOOT - 2) };
        // cable pays through the brush as the plug rises
        const shape = coil(c, end);
        let loop = 0;
        for (let n = 1, q = shape(0); n <= 16; n++) {
            const r = shape(n / 16);
            loop += Math.hypot(r.x - q.x, r.y - q.y, r.z - q.z);
            q = r;
        }
        c.seg = Math.max(loop, Math.hypot(a.x - end.x, a.y - end.y, a.z - end.z)) / (N - 1);
        const memory = 0.004 + 0.02 * smooth(clamp((t - 0.55) / 0.45));

        for (let n = 2; n < N - 1; n++) {
            const q = p[n], k = n / (N - 1);
            const vx = (q.x - q.px) * 0.975, vy = (q.y - q.py) * 0.975, vz = (q.z - q.pz) * 0.975;
            q.px = q.x; q.py = q.y; q.pz = q.z;
            q.x += vx;
            q.y += vy + GRAVITY * STEP * STEP;
            q.z += vz;
            // the cable remembers its coil
            const to = shape(k);
            q.x += (to.x - q.x) * memory;
            q.y += (to.y - q.y) * memory;
            q.z += (to.z - q.z) * memory;
        }
        if (t > 0.999 && !c.clicked) {
            c.clicked = time;
            // the jolt of the click runs down the cable
            for (let n = 3; n < N / 2; n++) {
                const jolt = Math.sin((n / (N / 2)) * Math.PI);
                p[n].px -= c.lean * 0.9 * jolt;
                p[n].pz -= 2.2 * jolt;
            }
        }
        // the first two points are held, so the cable leaves the boot straight
        const pin = () => {
            Object.assign(p[0], end);
            p[1].x = end.x - d.x * c.seg; p[1].y = end.y - d.y * c.seg; p[1].z = end.z - d.z * c.seg;
            Object.assign(p[N - 1], a);
        };
        const keep = (i: number, j: number, rest: number, stiff: number) => {
            const q = p[i], r = p[j];
            const dx = r.x - q.x, dy = r.y - q.y, dz = r.z - q.z, dist = Math.hypot(dx, dy, dz) || 1;
            const f = ((dist - rest) / dist) * 0.5 * stiff;
            q.x += dx * f; q.y += dy * f; q.z += dz * f;
            r.x -= dx * f; r.y -= dy * f; r.z -= dz * f;
        };
        // a cable is too stiff to ripple: even out small kinks, leave the big swing
        const ripple = () => {
            for (let n = 2; n < N - 1; n++) {
                const q = p[n], a0 = p[n - 1], b0 = p[n + 1];
                const x = ((a0.x + b0.x) / 2 - q.x) * 0.5, y = ((a0.y + b0.y) / 2 - q.y) * 0.5, z = ((a0.z + b0.z) / 2 - q.z) * 0.5;
                q.x += x; q.y += y; q.z += z;
                q.px += x; q.py += y; q.pz += z; // moving it this way adds no speed
            }
        };
        for (let pass = 0; pass < 14; pass++) {
            pin();
            for (let n = 0; n < N - 1; n++) keep(n, n + 1, c.seg, 1);
            for (let n = 0; n < N - 2; n++) keep(n, n + 2, c.seg * 2, 0.45); // stiffness
            for (let n = 0; n < N - 6; n += 2) keep(n, n + 6, c.seg * 5.8, 0.035);
            // nothing goes back through the face of the rack
            for (let n = 2; n < N - 1; n++) if (p[n].z < 0) p[n].z = 0;
        }
        for (let n = 0; n < 4; n++) ripple();
        pin();
    }

    const settle = (c: Cable) => {
        c.at = time - TRAVEL;
        c.clicked = time - 5;
        for (let n = 0; n < 420; n++) { step(c); sway(); }
    };

    // ---------- the brush ----------
    // two rows of bristles meet in the middle of the slot; fixed "random" so it looks hand-made
    const hairs: Hair[] = [];
    for (let x = 22, n = 0; x <= 378; x += HAIR, n++)
        for (const up of [false, true])
            hairs.push({ x, up, lean: (((n * 37 + (up ? 11 : 0)) % 13) - 6) * 0.28, len: 11 + ((n * 53 + (up ? 5 : 0)) % 7) * 0.45, dx: 0, vx: 0, lift: 0, vl: 0 });

    // what is in the slot right now: where, how wide, and how fast it is climbing
    function inSlot() {
        return cables.map((c) => {
            const t = time - c.at;
            const plugHere = c.tip.y - 18 < SLOT + 8 && c.tip.y + BOOT > SLOT - 8;
            const near = c.points.reduce((a, b) => (Math.abs(b.y - SLOT) < Math.abs(a.y - SLOT) ? b : a));
            return { x: plugHere ? c.tip.x : near.x, half: plugHere ? 17 : 8.5, rising: plugHere && t < TRAVEL ? 1 : 0, there: c.tip.y - 18 < SLOT + 6 };
        }).filter((q) => q.there);
    }

    function sway() {
        const here = inSlot();
        for (const h of hairs) {
            let push = 0, lift = 0;
            for (const q of here) {
                const d = h.x - q.x, over = q.half - Math.abs(d);
                if (over <= -5) continue;
                // pushed aside by what is in the way, and their neighbors lean with them
                const amount = clamp((over + 5) / (q.half + 5));
                push += (d < 0 ? -1 : 1) * Math.max(0, over + 2.5) * (h.up ? 0.95 : 0.55);
                lift += q.rising * amount * (h.up ? 9 : 3);
            }
            // lightly damped springs: they overshoot and quiver before settling
            h.vx += ((push - h.dx) * 700 - h.vx * 9) * STEP;
            h.dx += h.vx * STEP;
            h.vl += ((lift - h.lift) * 500 - h.vl * 8) * STEP;
            h.lift += h.vl * STEP;
        }
    }

    function bristles(up: boolean) {
        const root = up ? SLOT - 11 : SLOT + 11, way = up ? 1 : -1;
        ctx.lineCap = "round";
        // two shades, so single fibers stand out
        for (const [shadeOf, color] of [[0, "#111216"], [1, "#2e3036"], [2, "#53565e"]] as const) {
            ctx.strokeStyle = color;
            ctx.lineWidth = shadeOf === 2 ? 0.45 : 0.9;
            ctx.beginPath();
            hairs.forEach((h, n) => {
                if (h.up !== up || (n >> 1) % 3 !== shadeOf) return;
                const tipX = h.x + h.lean + h.dx, tipY = root + way * (h.len - h.lift * (up ? 1 : -0.35));
                ctx.moveTo(h.x, root);
                ctx.quadraticCurveTo(h.x + h.lean * 0.2 + h.dx * 0.2, root + way * h.len * 0.55, tipX, tipY);
            });
            ctx.stroke();
        }
    }

    // ---------- drawing ----------
    const box = (x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = fill;
        ctx.fill();
    };
    const down = (y0: number, y1: number, ...stops: string[]) => {
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
        return g;
    };
    const across = (x0: number, x1: number, ...stops: string[]) => {
        const g = ctx.createLinearGradient(x0, 0, x1, 0);
        stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
        return g;
    };
    // shadows are set in screen pixels, not drawing units
    const shade = (blur: number, x: number, y: number, alpha: number) => {
        const s = px;
        ctx.shadowColor = `rgba(0,0,0,${alpha})`;
        ctx.shadowBlur = blur * s;
        ctx.shadowOffsetX = x * s;
        ctx.shadowOffsetY = y * s;
    };
    const flat = () => { ctx.shadowColor = "transparent"; ctx.shadowBlur = ctx.shadowOffsetX = ctx.shadowOffsetY = 0; };

    // brushed metal: fine lines, made once
    const brush = Array.from({ length: 90 }, (_, i) => ({
        x: 8 + ((i * 97) % 340), y: 32 + ((i * 53) % 108), w: 14 + ((i * 29) % 46), light: i % 2 === 0,
    }));

    function chassis() {
        shade(22, 0, 14, 0.38);
        box(4, 28, 392, 116, 7, down(28, 144, "#77787d", "#4b4c51", "#3a3b3f", "#232427"));
        flat();
        for (const b of brush) {
            ctx.fillStyle = b.light ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.09)";
            ctx.fillRect(b.x, b.y, b.w, 0.5);
        }
        box(5, 29, 390, 1.2, 1, "rgba(255,255,255,.45)");
        box(15, 43, 370, 88, 4, down(43, 131, "#0c0c0e", "#1d1e21", "#242528"));
        box(16, 130, 368, 1, 0, "rgba(255,255,255,.18)");
        for (const [x, y] of [[9.5, 36], [390.5, 36], [9.5, 136], [390.5, 136]]) {
            const g = ctx.createRadialGradient(x - 1, y - 1, 0.3, x, y, 3.4);
            g.addColorStop(0, "#e9eaee"); g.addColorStop(1, "#45464a");
            ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
            ctx.fillStyle = "#222"; ctx.fillRect(x - 2, y - 0.5, 4, 1);
        }
        ctx.textAlign = "center";
        ctx.font = '600 7px "Archivo Variable", sans-serif';
        for (let i = 0; i < PORTS; i++) {
            const x = PORT_X(i);
            ctx.fillStyle = "#b9bbc0";
            ctx.fillText(String(i + 1), x, 53);
            // the jack: a metal shield, a dark hole and gold pins at the back
            box(x - 18.5, PORT_TOP - 1.5, 37, PORT_H + 3, 3, down(PORT_TOP, PORT_TOP + PORT_H, "#cfd1d6", "#6d6f75", "#a5a7ad"));
            box(x - 16, PORT_TOP + 1, 32, PORT_H - 2, 1.5, down(PORT_TOP, PORT_TOP + PORT_H, "#000", "#0b0b0c", "#1c1c1f"));
            for (let k = 0; k < 8; k++) box(x - 9.6 + k * 2.5, PORT_TOP + 3, 1.1, 7, 0.4, "#8d6f2a");
        }
    }

    function panel() {
        shade(18, 0, 11, 0.34);
        box(4, 214, 392, 50, 6, down(214, 264, "#5d5e63", "#3a3b3f", "#232427"));
        flat();
        box(5, 215, 390, 1.2, 1, "rgba(255,255,255,.4)");
        box(18, SLOT - 13, 364, 26, 4, down(SLOT - 13, SLOT + 13, "#8e9096", "#3c3d42", "#77787e"));
        box(20, SLOT - 11, 360, 22, 2.5, "#050506");
        for (const x of [10.5, 389.5]) {
            ctx.beginPath(); ctx.arc(x, SLOT, 3, 0, Math.PI * 2); ctx.fillStyle = "#9a9ca2"; ctx.fill();
            ctx.fillStyle = "#222"; ctx.fillRect(x - 2, SLOT - 0.5, 4, 1);
        }
    }

    // the near edge of the slot, over the roots of the lower bristles
    function lip() {
        box(18, SLOT + 10, 364, 6, 2, down(SLOT + 10, SLOT + 16, "#b4b6bc", "#55565c", "#2b2c30"));
    }

    function leds(c: Cable) {
        const since = time - c.clicked - 0.07;
        const x = PORT_X(c.i);
        [["#4dff8c", -14, 1.7], ["#ffb23e", 4, 0.23]].forEach(([color, dx, pace], n) => {
            let lit = 0;
            if (c.clicked && since > n * 0.06) {
                const s = since - n * 0.06;
                if (still) lit = 1;
                else if (s < 0.32) lit = Math.floor(s / 0.045) % 2 ? 0.1 : 1; // flicker on
                else {
                    // then traffic: a different rhythm on every port
                    const beat = Math.floor(s / ((pace as number) * (n ? 0.5 : 1) * 0.4) + c.i * 7);
                    lit = n ? ((beat * 7919 + c.i) % 11 > 3 ? 1 : 0.18) : beat % 9 === 0 ? 0.3 : 1;
                }
            }
            const lx = x + (dx as number);
            box(lx - 0.7, 59.3, 11.4, 8.4, 2, "#050506");
            if (lit) { ctx.shadowColor = color as string; ctx.shadowBlur = 9 * px * lit; }
            ctx.globalAlpha = lit ? 0.25 + lit * 0.75 : 1;
            box(lx, 60, 10, 7, 1.4, lit ? (color as string) : "#2a2b2e");
            flat();
            ctx.globalAlpha = 1;
            box(lx + 1.5, 60.8, 7, 1.6, 0.8, `rgba(255,255,255,${0.12 + lit * 0.45})`);
        });
    }

    // the cable's shadow on the wall behind: further out means further off and softer
    function shadow(c: Cable) {
        const away = 4000;
        ctx.save();
        ctx.beginPath();
        c.points.forEach((q, n) => {
            const at = project(q), off = Math.max(0, q.z + 8);
            ctx[n ? "lineTo" : "moveTo"](at.x + off * 0.13 - away, at.y + off * 0.17);
        });
        ctx.shadowColor = "rgba(0,0,0,.2)";
        ctx.shadowBlur = 13 * px;
        ctx.shadowOffsetX = away * px;
        ctx.lineWidth = CORD;
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.strokeStyle = "#000";
        ctx.stroke();
        ctx.restore();
    }

    // A round cable, a short piece at a time from the far end forward. Each piece
    // is stroked narrower and lighter, nudged toward the light.
    const coats: [number, string, number][] = [
        [1, css(mix(jacket, BLACK, 0.5)), 0],
        [0.82, css(mix(jacket, BLACK, 0.2)), -0.3],
        [0.6, css(jacket), -0.9],
        [0.34, css(mix(jacket, WHITE, 0.18)), -1.5],
        [0.12, css(mix(jacket, WHITE, 0.5)), -2.1],
    ];
    function cord(c: Cable) {
        const p = c.points.map(project);
        const mid = (a: number, b: number) => ({ x: (p[a].x + p[b].x) / 2, y: (p[a].y + p[b].y) / 2 });
        const pieces = Array.from({ length: N - 2 }, (_, n) => n + 1);
        pieces.sort((a, b) => c.points[a].z - c.points[b].z);
        ctx.lineCap = "round";
        // one whole coat at a time, so no piece's rim cuts across the next
        for (const [width, color, dx] of coats) {
            ctx.strokeStyle = color;
            for (const n of pieces) {
                const from = n === 1 ? p[0] : mid(n - 1, n), to = n === N - 2 ? p[N - 1] : mid(n, n + 1);
                ctx.lineWidth = CORD * width * p[n].s;
                ctx.beginPath();
                ctx.moveTo(from.x + dx * p[n].s, from.y);
                ctx.quadraticCurveTo(p[n].x + dx * p[n].s, p[n].y, to.x + dx * p[n].s, to.y);
                ctx.stroke();
            }
        }
    }

    function plug(c: Cable) {
        const at = project(c.tip), d = c.dir;
        const flat2 = Math.hypot(d.x, d.y);
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.scale(at.s, at.s);
        ctx.rotate(Math.atan2(d.x, -d.y));
        ctx.scale(1, Math.max(0.5, flat2)); // shorter when it points at you

        // the clear plug. Above the lip of the jack it is inside, in the dark.
        const top = -18;
        ctx.save();
        shade(6, 5, 5, 0.3);
        box(-10.5, top, 21, 20, 1.5, across(-10.5, 10.5, "rgba(150,160,170,.92)", "rgba(245,248,252,.9)", "rgba(215,222,230,.82)", "rgba(125,133,145,.92)"));
        flat();
        for (let k = 0; k < 8; k++) {
            box(-8.4 + k * 2.2, top + 1.5, 1.2, 8, 0.3, "#c9962f");
            box(-8.2 + k * 2.2, top + 1.5, 0.4, 8, 0.2, "#ffe49a");
            ctx.fillStyle = css(mix(jacket, k % 2 ? WHITE : BLACK, 0.3), 0.55);
            ctx.fillRect(-8.4 + k * 2.2, top + 10, 1.2, 9);
        }
        box(-4.5, top + 7, 9, 13, 1.5, "rgba(255,255,255,.34)"); // the latch
        box(-9.6, top + 0.8, 1.2, 18, 0.6, "rgba(255,255,255,.75)");
        ctx.restore();

        // the boot: molded rubber, ridged, tapering into the cable
        const body = () => {
            ctx.beginPath();
            ctx.moveTo(-13, 0);
            ctx.quadraticCurveTo(0, -2.2, 13, 0);
            ctx.lineTo(13.5, 17);
            ctx.bezierCurveTo(12, 24, 7, 27, 6.8, BOOT);
            ctx.lineTo(-6.8, BOOT);
            ctx.bezierCurveTo(-7, 27, -12, 24, -13.5, 17);
            ctx.closePath();
        };
        shade(8, 7, 7, 0.38);
        body();
        ctx.fillStyle = across(-13.5, 13.5, css(mix(jacket, BLACK, 0.34)), css(mix(jacket, WHITE, 0.3)), css(jacket), css(mix(jacket, BLACK, 0.48)));
        ctx.fill();
        flat();
        for (const ry of [6.5, 10.5, 14.5]) {
            box(-11.5, ry, 23, 1.7, 0.8, "rgba(0,0,0,.32)");
            box(-11.5, ry + 1.7, 23, 0.8, 0.4, "rgba(255,255,255,.22)");
        }
        for (const ry of [24, 27.5, 31]) box(-7.5, ry, 15, 1.1, 0.5, "rgba(0,0,0,.28)");
        box(-7.8, 1.5, 2.4, 15, 1.2, "rgba(255,255,255,.3)");
        ctx.restore();

        // darkness inside the jack falls across the part that has gone in
        const { x, y, z } = c.tip;
        const inside = clamp((PORT_TOP + PORT_H - (y - 18)) / 20);
        if (inside) {
            const near = Math.abs(x - PORT_X(c.i)) < 4 && z < 6 ? inside : 0;
            box(PORT_X(c.i) - 16, PORT_TOP + 1, 32, 17, 1.5, down(PORT_TOP, PORT_TOP + 18, `rgba(0,0,0,${0.9 * near})`, `rgba(0,0,0,${0.35 * near})`, "rgba(0,0,0,0)"));
        }
    }

    function draw() {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        chassis();
        panel();
        for (let i = 0; i < PORTS; i++) {
            const c = cables.find((q) => q.i === i);
            if (c) leds(c);
            else for (const dx of [-14, 4]) { box(PORT_X(i) + dx - 0.7, 59.3, 11.4, 8.4, 2, "#050506"); box(PORT_X(i) + dx, 60, 10, 7, 1.4, "#2a2b2e"); }
        }
        const order = [...cables].sort((a, b) => a.tip.z - b.tip.z);
        // the upper bristles are behind the cables, the lower ones in front
        bristles(true);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-200, -200, 800, SLOT + 211);
        ctx.clip();
        for (const c of order) shadow(c);
        for (const c of order) { cord(c); plug(c); }
        ctx.restore();
        bristles(false);
        lip();
    }

    const tick = (now: number) => {
        // a slow or hidden tab skips ahead a little rather than running wild
        owed = Math.min(0.1, owed + (last ? (now - last) / 1000 : 0));
        last = now;
        while (owed >= STEP) {
            owed -= STEP;
            time += STEP;
            cables.forEach(step);
            sway();
        }
        draw();
        frame = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(tick);

    return {
        /** Sends cables up until `count` ports are patched. */
        plug(count: number) {
            while (cables.length < count) {
                add(cables.length);
                if (still) settle(cables[cables.length - 1]);
            }
        },
        stop() {
            cancelAnimationFrame(frame);
            window.removeEventListener("resize", resize);
        },
    };
}
