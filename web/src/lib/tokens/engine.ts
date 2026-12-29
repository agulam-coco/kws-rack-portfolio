import { Color, Group, PerspectiveCamera, Raycaster, Scene, Vector2, WebGLRenderer } from "three";
import { currentLight, getBlend, lights, setLight } from "../lights";
import { reducedMotion } from "../screen";
import { dotSize, palette, type Role } from "./ink";
import { build, type Model } from "./models";

// Draws all the tokens. One hidden WebGL canvas draws them in sequence, and copies each one to
// its own canvas. The reason is that phones permit only a small number of WebGL canvases.

/** The controls of one token. */
export type Handle = {
    show: (on: boolean) => void; // make the token grow or shrink
    play: (on: boolean) => void; // start or stop the hover movement
    aim: (x: number, y: number) => void; // the position of the mouse, in window pixels
    // Presses the button on the screen. Returns true if the position is on the button.
    approve: (x: number, y: number, then: () => void) => boolean;
    remove: () => void;
};

/** The state of one token. */
type Token = {
    el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; model: Model; stand: Group;
    shown: boolean; playing: boolean; visible: boolean;
    size: number; // 0 to 1, how large the token is now
    energy: number; // 0 to 1, how much of the hover movement shows
    // The rotation. aim is the angle at which the token stops, or -1.
    angle: number; speed: number; aim: number;
    auto: number; // phones: time that stays for the automatic movement
    armed: boolean; // phones: true if the automatic movement can start again
    mouse: { x: number; y: number } | null;
    // The approval: the light to select, its time, if the light is on, and what to do after that.
    approved: { light: number; at: number; lit: boolean; then: () => void } | null;
};

const SPIN = 0.75; // radians each second at rest
const FULL = Math.PI * 2;
const BLINK = 0.11; // s for each blink after the approval
const LIGHTS_AT = 0.66; // s until the lights change
const LEAVE_AT = 1.25; // s until the write-up opens

const tokens = new Set<Token>();
let renderer: WebGLRenderer | null = null;
let failed = false; // true if the browser has no WebGL
let frame = 0, last = 0, time = 0;
const camera = new PerspectiveCamera(24, 1, 0.1, 50);

/** Returns how bright a color is. */
const lum = (c: Color) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
// These colors are made one time only, so that a frame does not make new objects.
const from = new Color(), to = new Color(), inkNow = new Color(), paperNow = new Color(), popNow = new Color();

/**
 * Moves the token colors to the colors of the page, also while a fader moves. `ease` is the part
 * of the distance to move, 0 to 1.
 */
function recolor(ease: number) {
    const { a, b, t } = getBlend();
    /** Calculates the current mix of one color. */
    const mix = (out: Color, key: "ink" | "paper" | "pop") => out.copy(from.setStyle(lights[a][key], "srgb-linear")).lerp(to.setStyle(lights[b][key], "srgb-linear"), t);
    mix(inkNow, "ink"); mix(paperNow, "paper"); mix(popNow, "pop");
    const flip = lum(inkNow) > lum(paperNow);
    const goal: Record<Role, Color> = {
        ink: inkNow, paper: paperNow, pop: popNow,
        light: flip ? inkNow : paperNow, dark: flip ? paperNow : inkNow,
    };
    for (const k of Object.keys(goal) as Role[]) palette[k].value.lerp(goal[k], ease);
}

/** Makes the hidden canvas on the first call. */
function start() {
    if (renderer || failed) return;
    try {
        renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
        renderer.setClearColor(0, 0);
        renderer.outputColorSpace = "srgb-linear"; // the colors are screen colors, so do not convert them
        renderer.setScissorTest(true);
        recolor(1);
    } catch { failed = true; }
}

// ---------- the question on the Watch My Tokens screen ----------
const ray = new Raycaster(), spot = new Vector2();

/** Returns true if the position is on the button of the token. */
function overButton(tk: Token, at: { x: number; y: number } | null) {
    const ask = tk.model.ask;
    if (!ask || !at || tk.energy < 0.6) return false; // the screen must show the question
    const r = tk.el.getBoundingClientRect();
    spot.set(((at.x - r.left) / r.width) * 2 - 1, 1 - ((at.y - r.top) / r.height) * 2);
    place(tk);
    tk.model.scene.updateMatrixWorld();
    ray.setFromCamera(spot, camera);
    const uv = ray.intersectObject(ask.glass)[0]?.uv;
    return !!uv && ask.onButton(uv.x, uv.y);
}

/** Updates the question on the screen, and does the steps after an approval. */
function question(tk: Token) {
    const ask = tk.model.ask;
    if (!ask) return;
    const yes = tk.approved;
    if (!yes) {
        const next = lights[(currentLight() + 1) % lights.length].id;
        return ask.show(next, overButton(tk, tk.mouse) ? "over" : "idle");
    }
    const age = time - yes.at;
    ask.show(lights[yes.light].id, age < LIGHTS_AT && Math.floor(age / BLINK) % 2 === 1 ? "off" : "on");
    if (age > LIGHTS_AT && !yes.lit) { yes.lit = true; setLight(yes.light); }
    if (age > LEAVE_AT) { tk.approved = null; yes.then(); }
}

/** Moves one token by `dt` seconds. */
function step(tk: Token, dt: number) {
    const still = reducedMotion();
    tk.size += ((tk.shown ? 1 : 0) - tk.size) * (1 - Math.exp(-dt * (tk.shown ? 7 : 16)));
    if (!tk.shown && tk.size < 0.02) tk.size = 0;

    if (tk.auto > 0) tk.auto -= dt;
    const play = (tk.playing || tk.auto > 0 || tk.approved !== null) && !still;
    tk.energy += ((play ? 1 : 0) - tk.energy) * (1 - Math.exp(-dt * 6));

    if (still) tk.angle = 0.45;
    else if (play) {
        // Turn one more time, then stop with the front toward you.
        if (tk.aim < 0) tk.aim = Math.ceil((tk.angle + Math.PI) / FULL) * FULL;
        tk.speed += ((tk.aim - tk.angle) * 26 - tk.speed * 8.5) * dt;
        tk.angle += tk.speed * dt;
    } else {
        tk.aim = -1;
        // A new token turns fast, then more slowly. It turns slowly at its front and fast at its
        // back, because the front shows what it is.
        const want = SPIN * (1.35 - Math.cos(tk.angle)) + (1 - tk.size) * 9;
        tk.speed += (want - tk.speed) * (1 - Math.exp(-dt * 4));
        tk.angle += tk.speed * dt;
    }
}

/** Draws one token and copies it to its canvas. */
function draw(tk: Token) {
    const r = renderer!, el = tk.el;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
    if (!w || !h) return;
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    tk.ctx.clearRect(0, 0, w, h);
    if (tk.size === 0) return;

    // The hidden canvas only becomes larger, so the browser does not make it again for each
    // frame.
    const big = r.domElement;
    if (big.width < w || big.height < h) r.setSize(Math.max(big.width, w), Math.max(big.height, h), false);
    r.setViewport(0, 0, w, h);
    r.setScissor(0, 0, w, h);

    dotSize.value = 4.2 * dpr;
    place(tk);
    const { model, stand } = tk;
    const bob = reducedMotion() ? 0 : Math.sin(time * 1.6) * 0.045;
    stand.scale.setScalar(Math.max(0.001, tk.size * (1 + tk.energy * 0.05)));
    stand.position.y = bob;
    model.spin.rotation.y = tk.angle;
    model.update(time, tk.energy);
    question(tk);
    r.render(model.scene, camera);
    tk.ctx.drawImage(big, 0, big.height - h, w, h, 0, 0, w, h);
}

/** Puts the camera at the correct distance for a token. */
function place(tk: Token) {
    camera.aspect = tk.el.width / tk.el.height;
    // Go as near as possible, but keep the token in the canvas during a full turn.
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const [across, up] = tk.model.fit;
    camera.position.z = Math.max(across / (half * camera.aspect), up / half);
    camera.updateProjectionMatrix();
}

/** Draws all the tokens that are in view. The loop stops when there are none. */
function loop(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    recolor(1 - Math.exp(-dt * 9));
    let busy = false;
    for (const tk of tokens) {
        if (!tk.visible || (!tk.shown && tk.size === 0)) continue;
        busy = true;
        step(tk, dt);
        draw(tk);
    }
    if (busy) wake();
}

/** Starts the loop, if it does not run. */
const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };

/**
 * Adds a token to a canvas.
 *
 * @param el - The canvas of the token.
 * @param id - The project id, or `"contact"`.
 * @param phone - True for the phone layout.
 * @returns The controls of the token, or `null` if the browser has no WebGL.
 */
export function mount(el: HTMLCanvasElement, id: string, phone: boolean): Handle | null {
    start();
    const ctx = el.getContext("2d");
    if (!renderer || !ctx) { el.style.display = "none"; return null; }

    const model = build(id);
    const scene: Scene = model.scene;
    const stand = new Group();
    stand.add(model.lean);
    scene.add(stand);
    const tk: Token = {
        el, ctx, model, stand, shown: false, playing: false, visible: false,
        size: 0, energy: 0, angle: -2.6, speed: SPIN, aim: -1, auto: 0, armed: true, mouse: null, approved: null,
    };
    tokens.add(tk);

    const seen = new IntersectionObserver(([e]) => { tk.visible = e.isIntersecting; if (tk.visible) wake(); });
    seen.observe(el);

    // Phones have no hover. Thus a token does its movement one time when it gets to the middle of
    // the screen.
    const middle = phone ? new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) { tk.armed = true; return; }
        if (tk.armed) { tk.armed = false; tk.auto = model.ask ? 7 : 2.6; } // longer if there is a button to press
    }, { rootMargin: "-46% 0px -46% 0px" }) : null;
    middle?.observe(el);

    return {
        show: (on) => {
            if (on && !tk.shown && tk.size < 0.02) { tk.angle = -2.6; tk.speed = 6; } // so that the first turn stops at the front
            tk.shown = on;
            if (on) wake(); else tk.playing = false;
            el.style.pointerEvents = on ? "" : "none";
        },
        play: (on) => { tk.playing = on; if (!on) tk.mouse = null; wake(); },
        aim: (x, y) => { tk.mouse = { x, y }; },
        approve: (x, y, then) => {
            if (tk.approved) return true; // the approval is in progress
            if (!overButton(tk, { x, y })) return false;
            tk.approved = { light: (currentLight() + 1) % lights.length, at: time, lit: false, then };
            wake();
            return true;
        },
        remove: () => {
            tokens.delete(tk);
            seen.disconnect();
            middle?.disconnect();
            model.dispose();
        },
    };
}
