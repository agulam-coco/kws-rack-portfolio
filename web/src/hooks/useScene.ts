import { useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import Lenis from "lenis";
import { stages } from "../data/site";
import { booted, isBooted } from "../lib/boot";
import { startHops } from "../lib/hops";
import { cameraState, setStage } from "../lib/cameraState";
import { gapBetween, shareOf, tallestCap, wordPath } from "../lib/nameShape";
import { isNarrow, NARROW, reducedMotion } from "../lib/screen";

/**
 * The rows of the name. Each row has five letters. The rack stands between the second and the
 * third letter of each row.
 */
const ROWS: [string, string][] = [["JA", "SON"], ["CH", "IGA"], ["BA", "TIA"]];

const STAGE_SCROLL = 0.9; // scroll distance between two stops, in screen heights
const SNAP_DELAY = 350; // ms without a scroll before the page moves to the nearest stop
const SNAP_TIME = 0.7; // s for the move to the nearest stop
const INTRO_HOLD = 0.55; // s that the name stays alone after the boot screen
const INTRO_TIME = 1.35; // s for the rack to come in
const TALLEST_SHELF = 370; // px, so that an enlarged shelf always fits on the screen

/** Returns the value between `a` and `b` at `t` (0 to 1). */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Keeps `v` between `a` and `b`. */
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Changes a linear 0-to-1 value into one with a slow start and a slow end. */
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Changes a linear 0-to-1 value into one with a slow end. */
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

let seen = false; // true after the rack comes in; it comes in only one time for each visit
let savedScroll = 0; // the scroll position when the visitor opened a write-up

/**
 * Runs the layout and the movement of the home page.
 *
 * - On phones and narrow windows, the home page is a usual page that scrolls.
 * - On wide screens, the view is fixed, and the scroll position moves the rack.
 *
 * @param scope - The main element of the home page.
 */
export function useScene(scope: RefObject<HTMLElement | null>) {
    useLayoutEffect(() => {
        const root = scope.current!;
        // A reload starts at the top, behind the boot screen. Without this line, the browser
        // restores the old scroll position before the intro runs. `savedScroll` does the restore
        // after a write-up.
        history.scrollRestoration = "manual";
        let stop = isNarrow() ? narrow(root) : wide(root);
        // When the window changes between the two layouts, start again.
        const mq = window.matchMedia(NARROW);
        const swap = () => { stop(); savedScroll = 0; stop = mq.matches ? narrow(root) : wide(root); };
        mq.addEventListener("change", swap);
        return () => {
            mq.removeEventListener("change", swap);
            stop();
            history.scrollRestoration = "auto"; // other pages keep the scroll position
        };
    }, [scope]);
}

/** Finds the elements of the home page that the two layouts move. */
function find(root: HTMLElement) {
    return {
        svg: root.querySelector<SVGSVGElement>(".wall")!,
        letters: [...root.querySelectorAll<SVGPathElement>(".wall path")],
        rack: root.querySelector<HTMLElement>(".rack")!,
        box: root.querySelector<HTMLElement>(".rack-box")!,
    };
}

// ---------- phones: a usual page ----------

/**
 * Starts the phone layout.
 *
 * @param root - The main element of the home page.
 * @returns A function that stops the layout and removes its styles.
 */
function narrow(root: HTMLElement) {
    const { svg, letters, rack, box } = find(root);
    let width = 0;
    /** Calculates the size of the name and of the rack. It runs again when the width changes. */
    const layout = () => {
        if (window.innerWidth === width) return; // the address bar changes only the height, so ignore it
        width = window.innerWidth;
        const m = 14, w = width - m * 2, gap = 9;
        // The name, the text and the light fader go on the first screen together.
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
    // The text changes its height when the correct font loads. Thus do the layout again.
    let alive = true;
    booted.then(() => { if (alive) { width = 0; layout(); } });

    const behavior = reducedMotion() ? ("auto" as const) : ("smooth" as const);
    // On phones, the browser controls the speed of the scroll, so the duration has no effect.
    cameraState.goTo = (id, _duration, project) => {
        if (id === "home") return window.scrollTo({ top: 0, behavior });
        const spot = root.querySelector(`[data-name="${project}"]`) ?? root.querySelector(`[data-panel="${id}"]`);
        spot?.scrollIntoView({ behavior });
    };
    /** Records the scroll position, for the return from a write-up. */
    const track = () => { savedScroll = window.scrollY; };
    // Start the hops when more than half of the rack is in view.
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

// ---------- wide screens: the scroll position moves the rack ----------

/**
 * Starts the wide layout.
 *
 * @param root - The main element of the home page.
 * @returns A function that stops the layout and removes its styles.
 */
function wide(root: HTMLElement) {
    const { svg, letters, rack } = find(root);
    const still = reducedMotion();
    const last = stages.length - 1;

    /** The position and the scale of the rack at one stop. */
    type Pose = { x: number; y: number; s: number };
    // W, H: window size. m: margin. pad: space beside the rack. cap: letter height. rowGap: space
    // between rows. rw: rack width. leftW: width of the letters to the left of the rack.
    let W = 0, H = 0, m = 0, pad = 0, cap = 0, rowGap = 0, rw = 1, leftW = 0;
    let poses: Pose[] = [];
    let closed: number[] = []; // width of the left letters while there is no gap for the rack
    const intro = { q: seen || still || savedScroll > 10 ? 1 : 0 }; // 0: only the name shows. 1: the rack is in position.
    let drawn = ""; // the state of the last frame, to skip frames that do not change

    /** Measures the window and calculates the pose of the rack at each stop. */
    const layout = () => {
        W = window.innerWidth;
        H = window.innerHeight;
        m = Math.max(14, Math.round(W * 0.013));
        pad = m * 0.9;
        const strip = Math.max(56, H * 0.075); // the line of text below the name
        const wall = H - m - strip;
        rowGap = m * 0.75;
        cap = (wall - rowGap * 2) / 3;
        rw = rack.offsetWidth;
        const rh = rack.offsetHeight;

        // s0 is the scale on the first screen. s1 is the scale at all the other stops.
        const s0 = Math.min(wall / rh, (W * 0.42) / rw);
        leftW = (W - m * 2 - rw * s0 - pad * 2) * 0.41;
        const s1 = Math.min((W * 0.53) / rw, (H * 0.94) / TALLEST_SHELF);
        const x1 = W - rw * s1 - m * 2;
        poses = stages.map((st, i) => {
            if (!i) return { s: s0, x: m + leftW + pad, y: m + wall - rh * s0 };
            const unit = rack.querySelector<HTMLElement>(`[data-stage="${st.id}"]`)!;
            // Put the shelf in the middle of the screen, but keep the bottom of the rack on the
            // floor.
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
    /** Draws one frame from the scroll position and the intro. */
    const draw = () => {
        const p = clamp(window.scrollY / (H * STAGE_SCROLL * last)) * last;
        const key = `${p.toFixed(4)} ${intro.q.toFixed(4)}`;
        if (key === drawn) {
            // The rack is at rest. Remove the hint, so that the browser draws the rack sharp at
            // its new size.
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

        // The letters move apart for the rack. Then they move off the screen.
        const gone = p > 0.995;
        svg.style.visibility = gone ? "hidden" : "";
        if (gone) return;
        const part = smooth(clamp(intro.q * 1.25)); // the letters move apart before the rack is fully up
        const slide = -(leftW + m * 2) * smooth(clamp(p * 1.4));
        // Never let the right letters become narrower than 75% of their width on the first
        // screen.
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

    // ---------- the intro: the rack comes in ----------
    let stopHops = () => { };
    /** Runs when the rack is in position. */
    const landed = () => { seen = true; stopHops = startHops(rack, () => cameraState.stage === 0); };
    const tween = intro.q === 1 ? null
        : gsap.to(intro, { q: 1, duration: INTRO_TIME, delay: INTRO_HOLD, ease: "power3.inOut", paused: true, onComplete: landed });
    let alive = true;
    booted.then(() => { if (alive) { if (tween) tween.play(); else landed(); } });

    // ---------- scrolling ----------
    const lenis = still ? null : new Lenis({ lerp: 0.14 });
    // Lenis scrolls with its own code, so the scroll lock in loader.css does not stop it.
    if (!isBooted) lenis?.stop();
    booted.then(() => { if (alive) lenis?.start(); });
    /** Runs for each frame: it moves the scroll and draws the page. */
    const tick = (time: number) => { lenis?.raf(time * 1000); draw(); };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    /** Scrolls to `y`. Without Lenis, the page goes there immediately. */
    const go = (y: number, duration: number) => {
        if (lenis) lenis.scrollTo(y, { duration, easing: easeOut });
        else window.scrollTo(0, y);
    };
    /** Returns the scroll position of a stop. */
    const stopAt = (i: number) => H * STAGE_SCROLL * i;

    // The visitor scrolls freely. Then the page moves to the nearest stop.
    let timer = 0, touching = false;
    /** Moves the page to the nearest stop. */
    const settle = () => {
        if (touching) return;
        const y = window.scrollY, to = stopAt(Math.round(y / stopAt(1)));
        if (Math.abs(to - y) > 2) go(to, SNAP_TIME);
    };
    /** Waits for the end of the scroll. */
    const onScroll = () => { window.clearTimeout(timer); timer = window.setTimeout(settle, SNAP_DELAY); };
    /** A finger is on the screen, so do not move the page. */
    const onDown = () => { touching = true; window.clearTimeout(timer); };
    /** The finger is off the screen. */
    const onUp = () => { touching = false; onScroll(); };
    /** Keeps the same stop when the window changes its size. */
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

    // When the visitor moves the focus with the keyboard, the rack moves to that item.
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
        cameraState.goTo = () => { };
        root.style.height = rack.style.transform = rack.style.willChange = svg.style.visibility = "";
        svg.removeAttribute("viewBox");
    };
}
