import { useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import Lenis from "lenis";
import { stages } from "../data/site";
import { booted, isBooted } from "../lib/boot";
import { startHops } from "../lib/hops";
import { cameraState, setStage } from "../lib/cameraState";
import { gapBetween, shareOf, tallestCap, wordPath } from "../lib/nameShape";
import { isNarrow, NARROW, reducedMotion } from "../lib/screen";

// The name is three rows of five letters, and the rack stands between the
// second and third letter of each.
const ROWS: [string, string][] = [["JA", "SON"], ["CH", "IGA"], ["BA", "TIA"]];

const STAGE_SCROLL = 0.9;  // how much scrolling moves you one stop (x screen height)
const SNAP_DELAY = 350;    // ms of no scrolling before it settles on the nearest stop
const SNAP_TIME = 0.7;     // s the settle takes
const INTRO_HOLD = 0.55;   // s the name stands alone, once the boot screen is gone, before the rack comes in
const INTRO_TIME = 1.35;   // s the rack takes to push through
const TALLEST_SHELF = 370; // px, so a zoomed-in shelf always fits the screen

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

let seen = false;    // the rack only pushes in once per visit
let savedScroll = 0; // where you were when you opened a write-up

export function useScene(scope: RefObject<HTMLElement | null>) {
    useLayoutEffect(() => {
        const root = scope.current!;
        // a reload starts at the top, behind the boot screen. Left alone, the
        // browser puts the old scroll back, part way down an intro that hasn't run.
        // (Coming back from a write-up is savedScroll's job.)
        history.scrollRestoration = "manual";
        let stop = isNarrow() ? narrow(root) : wide(root);
        // crossing between the phone page and the scene starts over
        const mq = window.matchMedia(NARROW);
        const swap = () => { stop(); savedScroll = 0; stop = mq.matches ? narrow(root) : wide(root); };
        mq.addEventListener("change", swap);
        return () => {
            mq.removeEventListener("change", swap);
            stop();
            history.scrollRestoration = "auto"; // other pages keep your place
        };
    }, [scope]);
}

function find(root: HTMLElement) {
    return {
        svg: root.querySelector<SVGSVGElement>(".wall")!,
        letters: [...root.querySelectorAll<SVGPathElement>(".wall path")],
        rack: root.querySelector<HTMLElement>(".rack")!,
        box: root.querySelector<HTMLElement>(".rack-box")!,
    };
}

// ---------- phones: a normal page ----------
function narrow(root: HTMLElement) {
    const { svg, letters, rack, box } = find(root);
    let width = 0;
    const layout = () => {
        if (window.innerWidth === width) return; // the address bar sliding isn't a resize
        width = window.innerWidth;
        const m = 14, w = width - m * 2, gap = 9;
        // the name, the words and the light switch share the first screen
        const room = window.innerHeight - m - root.querySelector<HTMLElement>(".strip")!.offsetHeight;
        const tall = Math.max(150, Math.min(window.innerHeight * 0.66, room));
        const cap = Math.min((tall - gap * 2) / 3, tallestCap(ROWS.map((r) => r.join("")), w));
        svg.style.height = `${cap * 3 + gap * 2}px`;
        ROWS.forEach(([a, b], i) => {
            const aw = shareOf(a, a + b, w, cap);
            const between = (gapBetween(a[1], b[0]) * cap) / 1000;
            const y = i * (cap + gap);
            letters[i * 2].setAttribute("d", wordPath(a, m, y, aw, cap));
            letters[i * 2 + 1].setAttribute("d", wordPath(b, m + aw + between, y, w - aw - between, cap));
        });
        const s = w / rack.offsetWidth;
        rack.style.transform = `scale(${s})`;
        box.style.height = `${rack.offsetHeight * s}px`;
    };
    layout();
    window.addEventListener("resize", layout);
    window.scrollTo(0, savedScroll);
    // the words change height once the real font is in
    let alive = true;
    booted.then(() => { if (alive) { width = 0; layout(); } });

    const behavior = reducedMotion() ? ("auto" as const) : ("smooth" as const);
    cameraState.goTo = (id, _duration, project) => {
        if (id === "home") return window.scrollTo({ top: 0, behavior });
        const spot = root.querySelector(`[data-name="${project}"]`) ?? root.querySelector(`[data-panel="${id}"]`);
        spot?.scrollIntoView({ behavior });
    };
    const track = () => { savedScroll = window.scrollY; };
    // start once most of the rack has scrolled into view
    let stopHops = () => { };
    const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        stopHops = startHops(rack, () => { const b = rack.getBoundingClientRect(); return b.bottom > 200 && b.top < window.innerHeight * 0.7; });
    }, { threshold: 0.55 });
    booted.then(() => io.observe(box));
    window.addEventListener("scroll", track, { passive: true });
    return () => {
        alive = false;
        window.removeEventListener("resize", layout);
        window.removeEventListener("scroll", track);
        io.disconnect();
        stopHops();
        cameraState.goTo = () => { };
        rack.style.transform = box.style.height = svg.style.height = "";
    };
}

// ---------- wide screens: scrolling moves the rack ----------
function wide(root: HTMLElement) {
    const { svg, letters, rack } = find(root);
    const still = reducedMotion();
    const last = stages.length - 1;

    type Pose = { x: number; y: number; s: number };
    let W = 0, H = 0, m = 0, pad = 0, cap = 0, rowGap = 0, rw = 1, leftW = 0;
    let poses: Pose[] = [];
    let closed: number[] = []; // width of the left letters while the name is whole
    const intro = { q: seen || still || savedScroll > 10 ? 1 : 0 }; // 0: the name alone, 1: the rack is in
    let drawn = "";

    const layout = () => {
        W = window.innerWidth;
        H = window.innerHeight;
        m = Math.max(14, Math.round(W * 0.013));
        pad = m * 0.9;
        const strip = Math.max(56, H * 0.075); // the one line of text under the name
        const wall = H - m - strip;
        rowGap = m * 0.75;
        cap = (wall - rowGap * 2) / 3;
        rw = rack.offsetWidth;
        const rh = rack.offsetHeight;

        const s0 = Math.min(wall / rh, (W * 0.42) / rw);
        leftW = (W - m * 2 - rw * s0 - pad * 2) * 0.41;
        const s1 = Math.min((W * 0.53) / rw, (H * 0.94) / TALLEST_SHELF);
        const x1 = W - rw * s1 - m * 2;
        poses = stages.map((st, i) => {
            if (!i) return { s: s0, x: m + leftW + pad, y: m + wall - rh * s0 };
            const unit = rack.querySelector<HTMLElement>(`[data-stage="${st.id}"]`)!;
            // shelves sit in the middle, but the rack never lifts off the floor
            const floor = H - m - rh * s1;
            const y = Math.max(floor, H / 2 - (unit.offsetTop + unit.offsetHeight / 2) * s1);
            return { s: s1, x: x1, y: i === last ? floor : y };
        });
        closed = ROWS.map(([a, b]) => shareOf(a, a + b, W - m * 2, cap));
        svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
        root.style.setProperty("--column", `${x1 - m * 3}px`);
        root.style.height = `${H * (1 + STAGE_SCROLL * last)}px`;
        drawn = "";
    };

    let movedAt = 0;
    const draw = () => {
        const p = clamp(window.scrollY / (H * STAGE_SCROLL * last)) * last;
        const key = `${p.toFixed(4)} ${intro.q.toFixed(4)}`;
        if (key === drawn) {
            // at rest: let the browser redraw the rack sharp at its new size
            if (rack.style.willChange && performance.now() - movedAt > 200) rack.style.willChange = "";
            return;
        }
        drawn = key;
        movedAt = performance.now();
        rack.style.willChange = "transform";

        cameraState.progress = p / last;
        savedScroll = window.scrollY;
        setStage(Math.round(p));

        const i = Math.min(last - 1, Math.floor(p)), t = p - i;
        const a = poses[i], b = poses[i + 1];
        const s = lerp(a.s, b.s, t), x = lerp(a.x, b.x, t);
        const y = lerp(a.y, b.y, t) + (1 - intro.q) * H * 1.02;
        rack.style.transform = `translate(${x}px, ${y}px) scale(${s})`;

        // the letters make room for the rack, then get pushed off the screen
        const gone = p > 0.995;
        svg.style.visibility = gone ? "hidden" : "";
        if (gone) return;
        const part = smooth(clamp(intro.q * 1.25)); // they part a little before the rack is all the way up
        const slide = -(leftW + m * 2) * smooth(clamp(p * 1.4));
        const right = x + rw * s + pad + clamp(p) * m * 2;
        const room = Math.max(W - m - right, (W - m - (poses[0].x + rw * poses[0].s + pad)) * 0.75);
        ROWS.forEach(([l, r], n) => {
            const top = m + n * (cap + rowGap);
            const between = (gapBetween(l[1], r[0]) * cap) / 1000;
            const lw = lerp(closed[n], leftW, part);
            const rx = lerp(m + closed[n] + between, right, part);
            const wide = lerp(W - m * 2 - closed[n] - between, room, part);
            letters[n * 2].setAttribute("d", wordPath(l, m + slide, top, lw, cap));
            letters[n * 2 + 1].setAttribute("d", wordPath(r, rx, top, wide, cap));
        });
    };

    layout();
    window.scrollTo(0, savedScroll);
    draw();

    // ---------- the rack pushes in ----------
    let stopHops = () => { };
    const landed = () => { seen = true; stopHops = startHops(rack, () => cameraState.stage === 0); };
    const tween = intro.q === 1 ? null
        : gsap.to(intro, { q: 1, duration: INTRO_TIME, delay: INTRO_HOLD, ease: "power3.inOut", paused: true, onComplete: landed });
    let alive = true;
    booted.then(() => { if (alive) { if (tween) tween.play(); else landed(); } });

    // ---------- scrolling ----------
    const lenis = still ? null : new Lenis({ lerp: 0.14 });
    cameraState.lenis = lenis;
    // Lenis scrolls by itself, so the lock in loader.css doesn't stop it
    if (!isBooted) lenis?.stop();
    booted.then(() => { if (alive) lenis?.start(); });
    const tick = (time: number) => { lenis?.raf(time * 1000); draw(); };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const go = (y: number, duration: number) => {
        if (lenis) lenis.scrollTo(y, { duration, easing: easeOut });
        else window.scrollTo(0, y);
    };
    const stopAt = (i: number) => H * STAGE_SCROLL * i;

    // scroll freely, then settle on the nearest stop
    let timer = 0, touching = false;
    const settle = () => {
        if (touching) return;
        const y = window.scrollY, to = stopAt(Math.round(y / stopAt(1)));
        if (Math.abs(to - y) > 2) go(to, SNAP_TIME);
    };
    const onScroll = () => { window.clearTimeout(timer); timer = window.setTimeout(settle, SNAP_DELAY); };
    const onDown = () => { touching = true; window.clearTimeout(timer); };
    const onUp = () => { touching = false; onScroll(); };
    const onResize = () => {
        const i = cameraState.stage;
        layout();
        window.scrollTo(0, stopAt(i));
        draw();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("touchend", onUp, { passive: true });
    window.addEventListener("resize", onResize);

    cameraState.goTo = (id, duration) => go(stopAt(stages.findIndex((s) => s.id === id)), duration);

    // tabbing to something moves the rack there, the same as scrolling would
    const onFocus = (e: FocusEvent) => {
        const el = e.target as HTMLElement;
        if (!el.matches(":focus-visible")) return;
        const id = el.closest<HTMLElement>("[data-stage]")?.dataset.stage
            ?? el.closest<HTMLElement>("[data-panel]")?.dataset.panel ?? "home";
        cameraState.goTo(id, 0.6);
    };
    root.addEventListener("focusin", onFocus);

    return () => {
        alive = false;
        tween?.kill();
        stopHops();
        gsap.ticker.remove(tick);
        lenis?.destroy();
        window.clearTimeout(timer);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("touchstart", onDown);
        window.removeEventListener("touchend", onUp);
        window.removeEventListener("resize", onResize);
        root.removeEventListener("focusin", onFocus);
        cameraState.lenis = null;
        cameraState.goTo = () => { };
        root.style.height = rack.style.transform = rack.style.willChange = svg.style.visibility = "";
        svg.removeAttribute("viewBox");
    };
}
