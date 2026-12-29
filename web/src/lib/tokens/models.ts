import {
    BoxGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh,
    PlaneGeometry, Scene, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
    type BufferGeometry, type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { drawing, font, MARK, MARK2, paint, picture, type Role } from "./ink";

// ---------- the 3D models of the tokens ----------
// Each token is a model of the real object. At angle 0, its front points to the camera. `update`
// gets the time and `e`, which goes from 0 to 1 during the hover movement.

/** The state of the button. "on" and "off" are the blinks after the approval. */
type AskMode = "idle" | "over" | "on" | "off";

/** The 3D model of one token. */
export type Model = {
    scene: Scene;
    lean: Group; // tilts the model to the camera
    spin: Group; // the engine turns this group
    update: (t: number, e: number) => void;
    dispose: () => void;
    ask?: { // only for the model with a screen: a question with a button
        glass: Mesh;
        onButton: (u: number, v: number) => boolean;
        show: (light: string, mode: AskMode) => void;
    };
    fit: [across: number, up: number]; // half of the space that the model needs, with its movement
};

// The axis on which the fan of the rack turns.
const Z = new Vector3(0, 0, 1);
/** A position: x, y, z. */
type At = [number, number, number];

/**
 * Makes an empty model.
 *
 * @param fit - Half of the space that the model needs.
 * @param tiltX - The tilt to the camera, in radians.
 * @param tiltZ - The tilt to the side, in radians.
 * @returns The groups of the model, `add` to add a part, and `dispose` to release the memory.
 */
function stage(fit: Model["fit"], tiltX: number, tiltZ = 0) {
    const scene = new Scene(), lean = new Group(), spin = new Group();
    lean.rotation.set(tiltX, 0, tiltZ);
    lean.add(spin);
    /** Adds a part to the model. `mat` is a role or a material. */
    const add = (geo: BufferGeometry, mat: Role | Material, at: At = [0, 0, 0], parent: Group = spin) => {
        const mesh = new Mesh(geo, typeof mat === "string" ? paint(mat) : mat);
        mesh.position.set(...at);
        parent.add(mesh);
        return mesh;
    };
    /** Releases the memory of all the parts. */
    const dispose = () => scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        (o.material as Material).dispose();
    });
    return { scene, lean, spin, add, dispose, fit };
}

/** Returns a box with round edges. */
const box = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
/** Returns a cylinder with its flat end toward the camera. */
const disc = (r: number, d: number, r2 = r, seg = 40) => new CylinderGeometry(r2, r, d, seg).rotateX(Math.PI / 2);

/** Watch My Tokens: the round ESP32 screen on its USB cable. */
function watch(): Model {
    const s = stage([1.35, 1.66], -0.08, -0.12);
    // Draws a part of the ring at the edge of the screen, from angle `a` to angle `b`.
    const ring = (c: CanvasRenderingContext2D, color: string, a: number, b: number, w: number) => {
        c.strokeStyle = color; c.lineWidth = w; c.lineCap = "round";
        c.beginPath(); c.arc(256, 256, 214, a, b); c.stroke();
    };
    const idle = drawing(512, 512, (c) => {
        ring(c, MARK, 0, Math.PI * 2, 5);
        ring(c, MARK2, -Math.PI / 2, -0.35, 24);
        c.fillStyle = MARK;
        font(c, 78); c.fillText("18 AGENTS", 256, 196);
        font(c, 54, 650); c.fillText("tokens 20%", 256, 284);
        c.fillStyle = MARK2; font(c, 54, 750); c.fillText("$1.56 today", 256, 350);
    });
    // The question that shows during a hover. The code draws it again when the light or the
    // button changes.
    const BUTTON = { x: 136, y: 312, w: 240, h: 88 };
    /** Draws the question or the approval. */
    const drawAsk = (c: CanvasRenderingContext2D, light: string, mode: AskMode) => {
        const done = mode === "on" || mode === "off";
        c.fillStyle = mode === "on" ? MARK2 : "#000"; // the full screen becomes bright after the approval
        c.fillRect(0, 0, 512, 512);
        ring(c, mode === "on" ? "#000" : MARK2, 0, Math.PI * 2, mode === "over" ? 34 : 24);
        c.fillStyle = MARK;
        font(c, done ? 74 : 72); c.fillText(done ? "APPROVED" : "APPROVE?", 256, done ? 226 : 192);
        font(c, 54, 600); c.fillText(`lights: ${light}`, 256, done ? 304 : 268);
        if (done) return;
        const grow = mode === "over" ? 12 : 0;
        c.fillStyle = mode === "over" ? MARK : MARK2;
        c.beginPath();
        c.roundRect(BUTTON.x - grow, BUTTON.y - grow / 2, BUTTON.w + grow * 2, BUTTON.h + grow, 60);
        c.fill();
        c.fillStyle = "#000"; font(c, mode === "over" ? 58 : 52, 750); c.fillText("approve", 256, 356);
    };
    const ask = drawing(512, 512, (c) => drawAsk(c, "blue", "idle"));
    let drawn = ""; // the question that the screen shows now
    // The back of the device: its pins and its chip.
    const under = drawing(512, 512, (c) => {
        c.fillStyle = MARK;
        for (let i = 0; i < 9; i++) for (const x of [118, 394]) { c.beginPath(); c.arc(x, 136 + i * 30, 9, 0, 7); c.fill(); }
        c.strokeStyle = MARK; c.lineWidth = 8; c.strokeRect(186, 186, 140, 140); c.fillRect(222, 222, 68, 68);
    });

    // The profile of the round body.
    const edge = [[0, -0.19], [0.88, -0.19], [0.97, -0.14], [1.01, -0.04], [1.01, 0.05], [0.97, 0.15], [0.9, 0.19], [0.87, 0.15], [0, 0.15]];
    s.add(new LatheGeometry(edge.map(([x, y]) => new Vector2(x, y)), 72).rotateX(Math.PI / 2), "ink");
    const screen = paint("paper", { map: idle, lit: 0 });
    const glass = s.add(new CircleGeometry(0.865, 64), screen, [0, 0, 0.16]);
    let steady = 0; // 1 while the mouse is on the button, so that the screen stays still
    s.add(new CircleGeometry(0.8, 48).rotateY(Math.PI), paint("ink", { map: under, mark: "paper" }), [0, 0, -0.195]);
    s.add(box(0.3, 0.12, 0.13), "pop", [0, -1.03, 0]);
    s.add(box(0.36, 0.3, 0.19, 0.06), "paper", [0, -1.22, 0]);
    s.add(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, -1.34, 0), new Vector3(0, -1.5, 0), new Vector3(0.07, -1.66, 0)]), 16, 0.055, 10), "ink");
    s.spin.children.forEach((o) => { o.position.y += 0.2; });

    return {
        ...s,
        update: (t, e) => {
            const u = screen.uniforms;
            u.uMap.value = e > 0.5 ? ask : idle;
            s.lean.rotation.x = -0.08 + Math.sin(t * 5) * 0.05 * e * (1 - steady); // a small nod that asks for an answer
        },
        ask: {
            glass,
            onButton: (u, v) => {
                const x = u * 512, y = (1 - v) * 512, slack = 14;
                return x > BUTTON.x - slack && x < BUTTON.x + BUTTON.w + slack && y > BUTTON.y - slack && y < BUTTON.y + BUTTON.h + slack;
            },
            show: (light, mode) => {
                steady += ((mode === "idle" ? 0 : 1) - steady) * 0.25;
                if (drawn === light + mode) return;
                drawn = light + mode;
                drawAsk((ask.image as HTMLCanvasElement).getContext("2d")!, light, mode);
                ask.needsUpdate = true;
            },
        },
        dispose: () => { s.dispose(); idle.dispose(); ask.dispose(); under.dispose(); },
    };
}

/** decibulb: the Zoom R24 mixer. */
function mixer(): Model {
    const s = stage([1.95, 1.62], 0.34, -0.05);
    s.add(box(2.5, 1.62, 0.26, 0.06), "light");
    for (const x of [-1.29, 1.29]) s.add(box(0.13, 1.7, 0.36, 0.05), "dark", [x, 0, 0.02]);
    s.add(box(2.3, 0.28, 0.03, 0.01), "dark", [0, 0.3, 0.135]);
    s.add(new PlaneGeometry(0.34, 0.2), paint("pop", { lit: 0 }), [0.86, 0.3, 0.153]);

    const knob = disc(0.068, 0.12, 0.055, 20), tick = box(0.018, 0.06, 0.02, 0.004);
    const knobs: Group[] = [];
    for (let i = 0; i < 9; i++) {
        const g = new Group();
        g.position.set(-1.08 + i * 0.185, 0.62, 0.18);
        s.add(knob, i === 8 ? "pop" : "dark", [0, 0, 0], g);
        s.add(tick, "light", [0, 0.03, 0.06], g);
        s.spin.add(g);
        knobs.push(g);
    }
    const slot = box(0.028, 0.66, 0.02, 0.006), cap = box(0.115, 0.16, 0.13, 0.02), line = box(0.117, 0.018, 0.132, 0.002);
    const levels = [0.7, 0.82, 0.6, 0.42, 0.55, 0.3, 0.66, 0.48, 0.74];
    const caps = levels.map((_, i) => {
        const x = -1.08 + i * 0.185, g = new Group();
        s.add(slot, "dark", [x, -0.27, 0.135]);
        s.add(cap, i === 8 ? "pop" : "dark", [0, 0, 0], g);
        s.add(line, "light", [0, 0, 0], g);
        g.position.set(x, 0, 0.2);
        s.spin.add(g);
        return g;
    });
    for (let i = 0; i < 9; i++) s.add(box(0.12, 0.05, 0.03, 0.01), i % 4 === 1 ? "pop" : "dark", [-1.08 + i * 0.185, -0.7, 0.14]);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
        s.add(box(0.1, 0.06, 0.03, 0.01), "dark", [0.68 + i * 0.145, 0.68 - r * 0.12, 0.14]);
        s.add(box(0.11, 0.07, 0.04, 0.01), "dark", [0.68 + i * 0.145, 0.04 - r * 0.12, 0.14]);
    }
    s.add(new TorusGeometry(0.13, 0.035, 10, 28), "dark", [0.76, -0.45, 0.15]);
    const wheel = new Group();
    wheel.position.set(1.05, -0.45, 0.17);
    s.add(disc(0.165, 0.09, 0.15), "dark", [0, 0, 0], wheel);
    s.add(disc(0.03, 0.02), "light", [0.085, 0, 0.05], wheel);
    s.spin.add(wheel);

    // The back of the mixer.
    s.add(box(2.2, 1.3, 0.02, 0.01), "dark", [0, 0, -0.13]);
    for (let i = 0; i < 8; i++) s.add(new TorusGeometry(0.075, 0.022, 8, 20), i % 3 ? "light" : "pop", [-0.95 + i * 0.27, 0.45, -0.15]);

    return {
        ...s,
        update: (t, e) => {
            caps.forEach((g, i) => {
                const wave = 0.5 + 0.42 * Math.sin(t * 4.2 - i * 0.62);
                g.position.y = -0.56 + (levels[i] * (1 - e) + wave * e) * 0.58;
            });
            knobs.forEach((g, i) => { g.rotation.z = Math.sin(i * 1.7) * 1.2 - e * Math.sin(t * 2.4 + i) * 1.1; });
            wheel.rotation.z = -t * (0.4 + 4 * e);
        },
    };
}

/** wifidar: the 3D radar, with the Wi-Fi signal on it. */
function radar(): Model {
    const s = stage([1.85, 1.72], 0.5);
    s.add(new CylinderGeometry(1.36, 1.28, 0.13, 72), "ink", [0, -0.62, 0]);
    s.add(new TorusGeometry(1.36, 0.03, 8, 72).rotateX(Math.PI / 2), "paper", [0, -0.555, 0]);
    for (const r of [0.42, 0.78, 1.1]) s.add(new TorusGeometry(r, 0.012, 6, 64).rotateX(Math.PI / 2), "paper", [0, -0.55, 0]);
    for (let i = 0; i < 6; i++) s.add(new BoxGeometry(2.6, 0.012, 0.012).rotateY((i * Math.PI) / 6), "paper", [0, -0.552, 0]);

    // The networks: angle, distance, height and color. A higher bar is a stronger signal.
    const nets: [number, number, number, Role][] = [[0.6, 0.72, 0.5, "paper"], [1.9, 0.98, 0.3, "pop"], [2.9, 0.62, 0.66, "paper"], [3.9, 1.02, 0.22, "paper"], [5.2, 0.86, 0.42, "pop"]];
    const bars = nets.map(([a, r, h, role]) => {
        const m = s.add(box(0.13, 1, 0.13, 0.02).translate(0, 0.5, 0), role, [Math.cos(a) * r, -0.55, Math.sin(a) * r]);
        m.scale.y = h;
        return m;
    });

    // The arm that turns.
    const arm = new Group();
    arm.position.y = -0.53;
    s.add(new BoxGeometry(1.32, 0.03, 0.045).translate(0.66, 0, 0), "pop", [0, 0, 0], arm);
    s.spin.add(arm);

    // The center of the radar, and the signal that comes from it.
    s.add(new SphereGeometry(0.13, 28, 20), "pop", [0, -0.36, 0]);
    const arcs = [0.36, 0.64, 0.92].map((r) =>
        s.add(new TorusGeometry(r, 0.075, 14, 40, Math.PI / 2).rotateZ(Math.PI / 4), "ink", [0, -0.36, 0]));
    const ends = [0.36, 0.64, 0.92].flatMap((r) => [Math.PI / 4, (Math.PI * 3) / 4].map((a) =>
        s.add(new SphereGeometry(0.075, 14, 10), "ink", [Math.cos(a) * r, -0.36 + Math.sin(a) * r, 0])));

    return {
        ...s,
        update: (t, e) => {
            arm.rotation.y = -t * (1.1 + 3.4 * e);
            bars.forEach((b, i) => { b.scale.y = nets[i][2] * (1 + e * (0.35 + 0.75 * Math.sin(t * 6 + i * 1.9))); });
            // The arcs become larger in sequence.
            arcs.forEach((a, i) => {
                const beat = 1 + e * 0.13 * Math.max(0, Math.sin(t * 6 - i * 0.9));
                a.scale.setScalar(beat);
                [0, 1].forEach((k) => {
                    const r = [0.36, 0.64, 0.92][i] * beat, ang = k ? (Math.PI * 3) / 4 : Math.PI / 4;
                    ends[i * 2 + k].position.set(Math.cos(ang) * r, -0.36 + Math.sin(ang) * r, 0);
                    ends[i * 2 + k].scale.setScalar(beat);
                });
            });
        },
    };
}

/** Freesound: the logo, with the words on the front and the fish on the back. */
function freesound(): Model {
    const s = stage([1.7, 1.82], -0.06, 0.09);
    const words = picture("/media/tokens/freesound-front.png"), fish = picture("/media/tokens/freesound-back.png");
    const W = 1.92, H = 2.32;
    s.add(box(W, H, 0.34, 0.09), "ink");
    s.add(new PlaneGeometry(W - 0.14, H - 0.14), paint("pop", { map: words, mark: "paper", mark2: "paper" }), [0, 0, 0.173]);
    s.add(new PlaneGeometry(W - 0.14, H - 0.14).rotateY(Math.PI), paint("paper", { map: fish, mark: "pop", mark2: "pop" }), [0, 0, -0.173]);

    // The sound that comes from the logo.
    const rings = [0, 1, 2].map(() => s.add(new TorusGeometry(1, 0.03, 8, 64), "ink"));
    return {
        ...s,
        update: (t, e) => {
            s.lean.rotation.z = 0.09 + Math.sin(t * 7) * 0.09 * e; // moves with the music
            const hit = 1 + Math.pow(Math.max(0, Math.sin(t * 7 * 2)), 6) * 0.045 * e;
            s.spin.scale.setScalar(hit);
            rings.forEach((r, i) => {
                const k = (t * 0.9 + i / 3) % 1;
                r.visible = e > 0.05;
                r.scale.set((1 + k * 0.48) * e, (1.1 + k * 0.38) * e, e * (1 - k) + 0.001);
                r.position.z = -0.1;
            });
        },
        dispose: () => { s.dispose(); words.dispose(); fish.dispose(); },
    };
}

/** Music: my Charvel guitar. */
function guitar(): Model {
    const s = stage([1.45, 1.75], -0.05, -0.42);
    const g = new Group();
    g.position.y = -0.74;
    g.scale.setScalar(0.8);
    s.spin.add(g);
    /** Adds a part to the guitar. */
    const put = (geo: BufferGeometry, role: Role, at: At) => s.add(geo, role, at, g);

    const b = new Shape();
    b.moveTo(-0.13, 0.42);
    b.bezierCurveTo(-0.2, 0.46, -0.24, 0.62, -0.36, 0.78); // up into the long horn
    b.bezierCurveTo(-0.45, 0.88, -0.56, 0.8, -0.55, 0.64);
    b.bezierCurveTo(-0.53, 0.42, -0.42, 0.28, -0.45, 0.06);  // waist
    b.bezierCurveTo(-0.5, -0.16, -0.68, -0.3, -0.66, -0.6);
    b.bezierCurveTo(-0.63, -0.95, -0.3, -1.04, 0.02, -1.03); // bottom
    b.bezierCurveTo(0.4, -1.02, 0.66, -0.9, 0.66, -0.55);
    b.bezierCurveTo(0.66, -0.28, 0.47, -0.16, 0.44, 0.04);   // waist
    b.bezierCurveTo(0.42, 0.2, 0.52, 0.32, 0.52, 0.5);
    b.bezierCurveTo(0.52, 0.66, 0.42, 0.7, 0.34, 0.6);       // short horn
    b.bezierCurveTo(0.24, 0.48, 0.2, 0.44, 0.13, 0.42);
    b.closePath();
    const bevel = { bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.045, bevelSegments: 4, curveSegments: 28 };
    put(new ExtrudeGeometry(b, { depth: 0.14, ...bevel }).translate(0, 0, -0.07), "pop", [0, 0, 0]);

    // The neck, the frets and the dots.
    put(box(0.2, 1.9, 0.09, 0.02), "light", [0, 1.2, 0.1]);
    put(box(0.185, 1.86, 0.03, 0.01), "dark", [0, 1.2, 0.15]);
    for (let i = 0; i < 15; i++) put(box(0.187, 0.012, 0.04, 0.003), "light", [0, 2.1 - 1.8 * (1 - Math.pow(0.94, i)) * 1.55, 0.152]);
    for (const y of [1.74, 1.47, 1.22, 0.98]) put(disc(0.022, 0.012, 0.022, 14), "light", [0, y, 0.166]);

    // The headstock, with all six tuners on one side.
    const h = new Shape();
    h.moveTo(-0.1, 0); h.lineTo(0.1, 0); h.lineTo(0.17, 0.16);
    h.bezierCurveTo(0.13, 0.4, 0.09, 0.52, 0.13, 0.66); h.lineTo(-0.02, 0.6); h.lineTo(-0.2, 0.14); h.closePath();
    put(new ExtrudeGeometry(h, { depth: 0.06, ...bevel, bevelThickness: 0.015, bevelSize: 0.015 }), "pop", [0, 2.14, 0.05]);
    for (let i = 0; i < 6; i++) {
        put(disc(0.022, 0.06, 0.022, 12), "light", [-0.09 + i * 0.022, 2.26 + i * 0.075, 0.15]);
        put(box(0.09, 0.035, 0.04, 0.01), "light", [-0.21 + i * 0.027, 2.27 + i * 0.075, 0.08]);
    }

    // Two small pickups, one large pickup, the bridge and two knobs.
    for (const y of [0.24, 0.0]) put(box(0.36, 0.09, 0.05, 0.02), "light", [0, y, 0.135]);
    put(box(0.38, 0.17, 0.05, 0.015), "light", [0, -0.25, 0.135]);
    put(box(0.36, 0.012, 0.055, 0.002), "dark", [0, -0.25, 0.136]);
    put(box(0.36, 0.16, 0.06, 0.015), "dark", [0, -0.47, 0.14]);
    for (const [x, y] of [[0.36, -0.36], [0.46, -0.58]]) put(disc(0.06, 0.09, 0.05, 20), "light", [x, y, 0.16]);

    const strings = [0, 1, 2, 3, 4, 5].map((i) => put(new CylinderGeometry(0.0055, 0.0055, 2.62, 5), "light", [-0.07 + i * 0.028, 0.84, 0.195]));

    // The back: two covers.
    put(box(0.3, 0.42, 0.02, 0.01), "ink", [0, -0.2, -0.125]);
    put(box(0.18, 0.24, 0.02, 0.01), "ink", [0.36, -0.52, -0.125]);

    return {
        ...s,
        update: (t, e) => {
            strings.forEach((m, i) => { m.position.x = -0.07 + i * 0.028 + Math.sin(t * 70 + i * 2) * 0.011 * e; });
            s.lean.rotation.z = -0.42 + Math.sin(t * 5.2) * 0.13 * e; // swings on its strap
            s.lean.position.y = Math.abs(Math.sin(t * 5.2)) * 0.07 * e;
        },
    };
}

/** Server Rack: the 3D-printed KWS rack on my desk. */
function rack(): Model {
    const s = stage([1.55, 1.6], 0.26);
    const W = 1.7, H = 1.9, D = 1.35;
    s.add(box(W - 0.1, H - 0.08, D - 0.1, 0.04), "dark");
    for (const y of [-H / 2, H / 2]) s.add(box(W + 0.14, 0.1, D + 0.04, 0.04), "light", [0, y, 0]);
    for (const x of [-1, 1]) {
        for (const z of [-1, 1]) s.add(box(0.1, H, 0.12, 0.03), "light", [x * (W / 2 + 0.02), 0, z * (D / 2 - 0.05)]);
        // The handles.
        const p = [[-0.5, 0], [-0.42, 0.2], [-0.24, 0.3], [0.24, 0.3], [0.42, 0.2], [0.5, 0]].map(([z, y]) => new Vector3(0, y, z));
        s.add(new TubeGeometry(new CatmullRomCurve3(p), 40, 0.065, 10), "light", [x * (W / 2 - 0.02), H / 2 + 0.02, 0]);
    }
    // The top, with its hexagon holes.
    const hex = new CylinderGeometry(0.085, 0.085, 0.02, 6);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7 - (r % 2); c++)
        s.add(hex, "dark", [-0.51 + c * 0.17 + (r % 2) * 0.085, H / 2 + 0.05, -0.32 + r * 0.155]);

    // The holes of the rails, at the front and at the back.
    for (const f of [1, -1]) for (const x of [-1, 1]) for (let i = 0; i < 9; i++)
        s.add(disc(0.018, 0.02, 0.018, 10), "light", [x * (W / 2 - 0.12), -0.76 + i * 0.19, f * (D / 2 - 0.04)]);

    // The switch, with its lights.
    const front = D / 2 - 0.05;
    s.add(box(1.24, 0.24, 0.08, 0.02), "ink", [0, 0.5, front]);
    const leds: Mesh[] = [];
    for (let i = 0; i < 5; i++) {
        s.add(box(0.13, 0.1, 0.03, 0.005), "paper", [-0.42 + i * 0.17, 0.47, front + 0.04]);
        leds.push(s.add(box(0.06, 0.035, 0.02, 0.004), paint("pop", { lit: 0 }), [-0.42 + i * 0.17, 0.57, front + 0.045]));
    }

    // Five sleds. Each sled holds a Raspberry Pi.
    const sleds = [0, 1, 2, 3, 4].map((i) => {
        const g = new Group();
        s.add(box(0.225, 0.86, 0.7, 0.02), "light", [0, 0, -0.32], g);
        for (let k = 0; k < 5; k++) s.add(box(0.13, 0.035, 0.02, 0.004).rotateZ(0.5), "dark", [0, 0.28 - k * 0.12, 0.035], g);
        s.add(disc(0.03, 0.02, 0.03, 14), paint("pop", { lit: 0 }), [0, -0.34, 0.035], g);
        g.position.set(-0.49 + i * 0.245, -0.2, front);
        s.spin.add(g);
        return g;
    });

    // The back: a fan and the power sockets.
    s.add(new TorusGeometry(0.3, 0.05, 10, 36), "light", [0, 0.25, -D / 2 + 0.04]);
    const fan = new Group();
    fan.position.set(0, 0.25, -D / 2 + 0.03);
    for (let i = 0; i < 5; i++) s.add(box(0.1, 0.24, 0.02, 0.01).translate(0, 0.14, 0).rotateZ((i * Math.PI * 2) / 5), "pop", [0, 0, 0], fan);
    s.spin.add(fan);
    for (let i = 0; i < 4; i++) s.add(box(0.2, 0.14, 0.03, 0.01), "light", [-0.42 + i * 0.28, -0.45, -D / 2 + 0.04]);

    s.spin.scale.setScalar(0.9);
    s.spin.position.y = -0.08;
    return {
        ...s,
        update: (t, e) => {
            sleds.forEach((g, i) => { g.position.z = front + e * 0.3 * (0.5 + 0.5 * Math.sin(t * 3.4 - i * 0.8)); });
            leds.forEach((m, i) => { m.visible = Math.sin(t * (5 + i * 2.3) + i * 4) > -0.3; });
            fan.rotateOnAxis(Z, 0.05 + 0.3 * e);
        },
    };
}

/** Contact: the end of the last cable, in front of its jack. */
function plug(): Model {
    const s = stage([1.9, 1.42], 0.3, -0.06);
    // The jack.
    const jack = new Group();
    s.add(box(0.62, 1.1, 1.1, 0.07), "ink", [0.31, 0, 0], jack);
    s.add(box(0.06, 0.74, 0.8, 0.02), "paper", [0.0, -0.02, 0], jack);
    s.add(box(0.04, 0.58, 0.66, 0.01), "dark", [-0.02, -0.04, 0], jack);
    s.add(box(0.04, 0.12, 0.26, 0.01), "dark", [-0.02, 0.3, 0], jack);
    const leds = [-0.42, 0.42].map((z) => s.add(box(0.04, 0.12, 0.18, 0.02), paint("pop", { lit: 0 }), [0, 0.45, z], jack));
    // Behind the jack: the block that holds the wires of the wall socket.
    s.add(box(0.3, 0.78, 0.82, 0.04), "light", [0.72, 0, 0], jack);
    for (const y of [-0.24, 0.24]) for (let i = 0; i < 4; i++) {
        s.add(box(0.12, 0.26, 0.06, 0.01), "dark", [0.84, y, -0.27 + i * 0.18], jack);
        s.add(box(0.16, 0.06, 0.07, 0.02), i % 2 ? "pop" : "ink", [0.86, y, -0.27 + i * 0.18], jack);
    }
    s.add(box(0.06, 0.08, 0.5, 0.01), "pop", [0.86, 0, 0], jack);
    s.spin.add(jack);

    // The plug: a clear body, eight contacts, the clip, a boot and the cable.
    const p = new Group();
    s.add(box(0.95, 0.5, 0.6, 0.04), "light", [0, 0, 0], p);
    for (let i = 0; i < 8; i++) s.add(box(0.36, 0.05, 0.04, 0.005), "pop", [0.28, -0.24, -0.231 + i * 0.066], p);
    for (let i = 0; i < 8; i++) s.add(box(0.5, 0.02, 0.03, 0.004), i % 2 ? "pop" : "ink", [-0.12, 0.25, -0.231 + i * 0.066], p);
    s.add(box(0.62, 0.05, 0.2, 0.02).rotateZ(-0.16), "light", [0.02, 0.36, 0], p);
    s.add(box(0.5, 0.42, 0.46, 0.1), "pop", [-0.66, 0, 0], p);
    for (let i = 0; i < 3; i++) s.add(box(0.05, 0.46, 0.5, 0.02), "ink", [-0.56 - i * 0.11, 0, 0], p);
    s.add(new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.85, 0, 0), new Vector3(-1.12, -0.02, 0), new Vector3(-1.3, -0.25, 0.05), new Vector3(-1.22, -0.55, 0.12), new Vector3(-0.92, -0.72, 0.1)]), 40, 0.12, 14), "pop", [0, 0, 0], p);
    s.spin.add(p);
    s.spin.position.y = 0.08;

    return {
        ...s,
        update: (t, e) => {
            // During a hover, the plug goes in and the lights come on.
            const click = e * e * (3 - 2 * e);
            jack.position.x = 0.5 - 0.12 * click;
            p.position.x = -0.36 + Math.sin(t * 2) * 0.035 * (1 - e) + 0.32 * click;
            leds.forEach((m, i) => { m.visible = e > 0.7 ? Math.sin(t * (i ? 17 : 3) + i) > -0.5 : i === 0 && Math.sin(t * 2) > 0.6; });
        },
    };
}

/** The function that makes each model, by project id. */
const makers: Record<string, () => Model> = {
    "watch-my-tokens": watch, decibulb: mixer, wifidar: radar, freesound, guitars: guitar, "server-rack": rack, contact: plug,
};

/** Makes the model for a project. An unknown id gets the Watch My Tokens model. */
export const build = (id: string) => (makers[id] ?? watch)();
