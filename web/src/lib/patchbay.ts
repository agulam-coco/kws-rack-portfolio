// The boot screen's picture: a switch seen head on, and patch cables with a bit
// of real weight to them. Each cable is a rope of points (Verlet integration):
// gravity pulls on it, it resists sharp bends, and it swings and settles after
// its plug clicks in. Everything is drawn on one canvas.

export const PORTS = 8;

const TRAVEL = 0.62;   // s a plug takes to reach its port
const N = 34;          // points in a cable
const STEP = 1 / 120;  // s of physics at a time
const GRAVITY = 1500;

// sizes in drawing units; the switch is 400 wide
const PORT_X = (i: number) => 46 + i * 44;
const PORT_TOP = 76, PORT_H = 34;
const SEAT = 98;       // where a plug's boot starts once it is all the way in
const BOOT = 34;       // boot length
const CORD = 12;       // cable width

type Pt = { x: number; y: number; px: number; py: number };
type Cable = { i: number; at: number; points: Pt[]; seg: number; clicked: number; tip: { x: number; y: number }; lean: number };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => 1 - (1 - t) ** 3;
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type RGB = [number, number, number];
const rgb = (hex: string): RGB => {
    const n = parseInt(hex.trim().slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
const WHITE: RGB = [255, 255, 255], BLACK: RGB = [0, 0, 0];

export function patchbay(canvas: HTMLCanvasElement, still: boolean) {
    const ctx = canvas.getContext("2d")!;
    const style = getComputedStyle(document.documentElement);
    const field = rgb(style.getPropertyValue("--field"));
    const ink = rgb(style.getPropertyValue("--ink"));
    const jacket = mix(field, ink, 0.42); // cables are a deeper shade of the page

    const cables: Cable[] = [];
    let W = 0, H = 0, u = 1, ox = 0, oy = 0, floor = 0;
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
        oy = H * 0.44 - 86 * u;
        floor = (H - oy) / u; // bottom of the screen, in drawing units
        ctx.setTransform(dpr * u, 0, 0, dpr * u, dpr * ox, dpr * oy);
        // a new size moves the floor: hang the cables again
        if (cables.length && before !== u) cables.splice(0).forEach((c) => { add(c.i); settle(cables[cables.length - 1]); });
    };

    // ---------- physics ----------
    // the tail stays off the bottom of the screen, a little toward the middle
    const anchor = (c: Cable) => {
        const x = PORT_X(c.i);
        return { x: 200 + (x - 200) * 0.22 + c.lean * 10, y: floor + 90 };
    };

    // where the plug is: up from below on a curve, the last stretch straight in
    const tipAt = (c: Cable, t: number) => {
        const x = PORT_X(c.i), from = { x: x + c.lean * 70, y: floor + 30 };
        const under = SEAT + 62;
        if (t < 0.72) {
            const k = smooth(t / 0.72);
            return { x: lerp(from.x, x, ease(k)), y: lerp(from.y, under, k) };
        }
        const k = (t - 0.72) / 0.28;
        return { x, y: lerp(under, SEAT, k * k) }; // speeds up into the click
    };

    function add(i: number) {
        const lean = (i < PORTS / 2 ? -1 : 1) * (0.45 + ((i * 37) % 10) / 16);
        const c: Cable = { i, at: time, points: [], seg: 1, clicked: 0, tip: { x: 0, y: 0 }, lean };
        c.tip = tipAt(c, 0);
        const a = anchor(c);
        for (let n = 0; n < N; n++) {
            const k = n / (N - 1);
            const x = lerp(c.tip.x, a.x, k) + Math.sin(k * Math.PI) * lean * 24;
            const y = lerp(c.tip.y + BOOT, a.y, k);
            c.points.push({ x, y, px: x, py: y });
        }
        cables.push(c);
    }

    function step(c: Cable) {
        const t = clamp((time - c.at) / TRAVEL);
        c.tip = tipAt(c, t);
        const a = anchor(c), p = c.points;
        const head = { x: c.tip.x, y: c.tip.y + BOOT - 2 };
        // cable pays out as the plug rises, with slack left over to make the bend
        const slack = lerp(1.015, 1.065, smooth(t));
        c.seg = (Math.hypot(a.x - head.x, a.y - head.y) * slack) / (N - 1);

        for (let n = 2; n < N - 1; n++) {
            const q = p[n];
            const vx = (q.x - q.px) * 0.982, vy = (q.y - q.py) * 0.982;
            q.px = q.x; q.py = q.y;
            q.x += vx;
            q.y += vy + GRAVITY * STEP * STEP;
        }
        if (t === 1 && !c.clicked) {
            c.clicked = time;
            // the jolt of the click runs down the cable
            for (let n = 3; n < N / 2; n++) p[n].px -= c.lean * 1.7 * Math.sin((n / (N / 2)) * Math.PI);
        }
        // the first two points are held, so the cable leaves the boot straight
        const pin = () => {
            p[0].x = head.x; p[0].y = head.y;
            p[1].x = head.x; p[1].y = head.y + c.seg;
            p[N - 1].x = a.x; p[N - 1].y = a.y;
        };
        const keep = (i: number, j: number, rest: number, stiff: number) => {
            const q = p[i], r = p[j];
            const dx = r.x - q.x, dy = r.y - q.y, d = Math.hypot(dx, dy) || 1;
            const f = ((d - rest) / d) * 0.5 * stiff;
            q.x += dx * f; q.y += dy * f;
            r.x -= dx * f; r.y -= dy * f;
        };
        for (let pass = 0; pass < 14; pass++) {
            pin();
            for (let n = 0; n < N - 1; n++) keep(n, n + 1, c.seg, 1);
            for (let n = 0; n < N - 2; n++) keep(n, n + 2, c.seg * 2, 0.45); // stiffness
            for (let n = 0; n < N - 6; n += 2) keep(n, n + 6, c.seg * 6, 0.09);
        }
        pin();
    }

    const settle = (c: Cable) => {
        c.at = time - TRAVEL;
        c.clicked = time - 5;
        for (let n = 0; n < 240; n++) step(c);
    };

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
        const s = ctx.getTransform().a;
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
            if (lit) { ctx.shadowColor = color as string; ctx.shadowBlur = 9 * ctx.getTransform().a * lit; }
            ctx.globalAlpha = lit ? 0.25 + lit * 0.75 : 1;
            box(lx, 60, 10, 7, 1.4, lit ? (color as string) : "#2a2b2e");
            flat();
            ctx.globalAlpha = 1;
            box(lx + 1.5, 60.8, 7, 1.6, 0.8, `rgba(255,255,255,${0.12 + lit * 0.45})`);
        });
    }

    function path(p: Pt[]) {
        ctx.beginPath();
        ctx.moveTo(p[0].x, p[0].y);
        for (let n = 1; n < p.length - 1; n++) ctx.quadraticCurveTo(p[n].x, p[n].y, (p[n].x + p[n + 1].x) / 2, (p[n].y + p[n + 1].y) / 2);
        ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
    }

    // a round cable: stroke it again and again, narrower and lighter, nudged toward the light
    function cord(c: Cable) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const coat = (width: number, color: RGB, dx: number, alpha = 1) => {
            ctx.save();
            ctx.translate(dx, 0);
            path(c.points);
            ctx.lineWidth = width;
            ctx.strokeStyle = css(color, alpha);
            ctx.stroke();
            ctx.restore();
        };
        shade(9, 9, 7, 0.34);
        coat(CORD, mix(jacket, BLACK, 0.5), 0);
        flat();
        coat(CORD * 0.84, mix(jacket, BLACK, 0.22), -0.3);
        coat(CORD * 0.62, jacket, -1);
        coat(CORD * 0.38, mix(jacket, WHITE, 0.16), -1.6);
        coat(CORD * 0.14, mix(jacket, WHITE, 0.6), -2.3, 0.75);
    }

    function plug(c: Cable) {
        const { x, y } = c.tip;
        const lean = still ? 0 : Math.atan2(c.tip.x - PORT_X(c.i), 90) * 0.6;
        ctx.save();
        ctx.translate(x, y + BOOT / 2);
        ctx.rotate(-lean);
        ctx.translate(0, -BOOT / 2);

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
        const depth = clamp((PORT_TOP + PORT_H - (y - 18)) / 20);
        if (depth) {
            const near = Math.abs(x - PORT_X(c.i)) < 4 ? depth : 0;
            box(PORT_X(c.i) - 16, PORT_TOP + 1, 32, 17, 1.5, down(PORT_TOP, PORT_TOP + 18, `rgba(0,0,0,${0.9 * near})`, `rgba(0,0,0,${0.35 * near})`, "rgba(0,0,0,0)"));
        }
    }

    function draw() {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        chassis();
        for (let i = 0; i < PORTS; i++) {
            const c = cables.find((q) => q.i === i);
            if (c) leds(c);
            else for (const dx of [-14, 4]) { box(PORT_X(i) + dx - 0.7, 59.3, 11.4, 8.4, 2, "#050506"); box(PORT_X(i) + dx, 60, 10, 7, 1.4, "#2a2b2e"); }
        }
        for (const c of cables) { cord(c); plug(c); }
    }

    const tick = (now: number) => {
        // a slow or hidden tab skips ahead a little rather than running wild
        owed = Math.min(0.1, owed + (last ? (now - last) / 1000 : 0));
        last = now;
        while (owed >= STEP) {
            owed -= STEP;
            time += STEP;
            cables.forEach(step);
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
