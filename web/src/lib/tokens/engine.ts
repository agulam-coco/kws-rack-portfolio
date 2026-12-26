import { Color, Group, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { getBlend, lights } from "../lights";
import { reducedMotion } from "../screen";
import { dotSize, palette, type Role } from "./ink";
import { build, type Model } from "./models";

// Draws every token. One hidden WebGL canvas renders them in turn and copies
// each into its own spot, because phones only allow a few WebGL canvases.

export type Handle = {
    show: (on: boolean) => void;  // grow in or shrink away
    play: (on: boolean) => void;  // the hover move
    remove: () => void;
};

type Token = {
    el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; model: Model; stand: Group;
    shown: boolean; playing: boolean; visible: boolean;
    size: number;    // 0 to 1, how grown in it is
    energy: number;  // 0 to 1, how far into the hover move
    angle: number; speed: number; aim: number;
    auto: number;    // phones: time left of the move it does by itself
    armed: boolean;
};

const SPIN = 0.75;      // radians a second while idle
const FULL = Math.PI * 2;

const tokens = new Set<Token>();
let renderer: WebGLRenderer | null = null;
let failed = false;
let frame = 0, last = 0, time = 0;
const camera = new PerspectiveCamera(24, 1, 0.1, 50);

const lum = (c: Color) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
const from = new Color(), to = new Color(), inkNow = new Color(), paperNow = new Color(), popNow = new Color();

// follow the lights, half way through a fader's travel included
function recolor(ease: number) {
    const { a, b, t } = getBlend();
    const mix = (out: Color, key: "ink" | "paper" | "pop") => out.copy(from.setStyle(lights[a][key], "srgb-linear")).lerp(to.setStyle(lights[b][key], "srgb-linear"), t);
    mix(inkNow, "ink"); mix(paperNow, "paper"); mix(popNow, "pop");
    const flip = lum(inkNow) > lum(paperNow);
    const goal: Record<Role, Color> = {
        ink: inkNow, paper: paperNow, pop: popNow,
        light: flip ? inkNow : paperNow, dark: flip ? paperNow : inkNow,
    };
    for (const k of Object.keys(goal) as Role[]) palette[k].value.lerp(goal[k], ease);
}

function start() {
    if (renderer || failed) return;
    try {
        renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
        renderer.setClearColor(0, 0);
        renderer.outputColorSpace = "srgb-linear"; // colors are already screen colors
        renderer.setScissorTest(true);
        recolor(1);
    } catch { failed = true; }
}

function step(tk: Token, dt: number) {
    const still = reducedMotion();
    tk.size += ((tk.shown ? 1 : 0) - tk.size) * (1 - Math.exp(-dt * (tk.shown ? 7 : 16)));
    if (!tk.shown && tk.size < 0.02) tk.size = 0;

    if (tk.auto > 0) tk.auto -= dt;
    const play = (tk.playing || tk.auto > 0) && !still;
    tk.energy += ((play ? 1 : 0) - tk.energy) * (1 - Math.exp(-dt * 6));

    if (still) tk.angle = 0.45;
    else if (play) {
        // one more turn, then settle facing you
        if (tk.aim < 0) tk.aim = Math.ceil((tk.angle + Math.PI) / FULL) * FULL;
        tk.speed += ((tk.aim - tk.angle) * 26 - tk.speed * 8.5) * dt;
        tk.angle += tk.speed * dt;
    } else {
        tk.aim = -1;
        // a new token arrives spinning fast and calms down
        // it lingers on its front and hurries past its back, since the front explains it
        const want = SPIN * (1.35 - Math.cos(tk.angle)) + (1 - tk.size) * 9;
        tk.speed += (want - tk.speed) * (1 - Math.exp(-dt * 4));
        tk.angle += tk.speed * dt;
    }
}

function draw(tk: Token) {
    const r = renderer!, el = tk.el;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
    if (!w || !h) return;
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    tk.ctx.clearRect(0, 0, w, h);
    if (tk.size === 0) return;

    // the shared canvas only ever grows, so it isn't rebuilt every frame
    const big = r.domElement;
    if (big.width < w || big.height < h) r.setSize(Math.max(big.width, w), Math.max(big.height, h), false);
    r.setViewport(0, 0, w, h);
    r.setScissor(0, 0, w, h);

    dotSize.value = 4.2 * dpr;
    camera.aspect = w / h;
    // as close as it can get without the token leaving the canvas mid-spin
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const [across, up] = tk.model.fit;
    camera.position.z = Math.max(across / (half * camera.aspect), up / half);
    camera.updateProjectionMatrix();

    const { model, stand } = tk;
    const bob = reducedMotion() ? 0 : Math.sin(time * 1.6) * 0.045;
    stand.scale.setScalar(Math.max(0.001, tk.size * (1 + tk.energy * 0.05)));
    stand.position.y = bob;
    model.spin.rotation.y = tk.angle;
    model.update(time, tk.energy);
    r.render(model.scene, camera);
    tk.ctx.drawImage(big, 0, big.height - h, w, h, 0, 0, w, h);
}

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
const wake = () => { if (!frame) frame = requestAnimationFrame(loop); };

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
        size: 0, energy: 0, angle: -2.6, speed: SPIN, aim: -1, auto: 0, armed: true,
    };
    tokens.add(tk);

    const seen = new IntersectionObserver(([e]) => { tk.visible = e.isIntersecting; if (tk.visible) wake(); });
    seen.observe(el);

    // no hover on phones, so a token does its move once as it reaches the middle
    const middle = phone ? new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) { tk.armed = true; return; }
        if (tk.armed) { tk.armed = false; tk.auto = 2.6; }
    }, { rootMargin: "-46% 0px -46% 0px" }) : null;
    middle?.observe(el);

    return {
        show: (on) => {
            if (on && !tk.shown && tk.size < 0.02) { tk.angle = -2.6; tk.speed = 6; } // so the arriving spin ends on the front
            tk.shown = on;
            if (on) wake(); else tk.playing = false;
            el.style.pointerEvents = on ? "" : "none";
        },
        play: (on) => { tk.playing = on; wake(); },
        remove: () => {
            tokens.delete(tk);
            seen.disconnect();
            middle?.disconnect();
            model.dispose();
        },
    };
}
