import {
    ACESFilmicToneMapping, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight,
    ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshStandardMaterial, type MeshStandardMaterialParameters,
    PCFShadowMap, PerspectiveCamera, Scene, Shape,
    TubeGeometry, Vector3, WebGLRenderer,
} from "three";
import { getBlend, lights } from "../lights";
import { isNarrow, reducedMotion } from "../screen";
import { grain, layerLines, wear, weave } from "./textures";

/**
 * The 3D rack, seen from the front.
 *
 * The flat rack of the page stays in its position, with its links, text and lights. It only stops
 * the paint of its surfaces (`.is-3d` in `rack3d.css`). This code measures all the sizes from the
 * flat rack, so the two always agree. It draws a frame only when something on the rack changes.
 */

const PAD = 32; // space around the rack, for parts that hop past its edge
const FAR = 4000; // camera distance; it is large, so there is almost no perspective
const BOOT = 11; // length of the boot behind each plug (the same as in Cables.tsx)
// The height of the cables above the plates.
const CABLE_Z = 17;

/** A rectangle, in rack pixels. */
type Box = { x: number; y: number; w: number; h: number };
/** A 3D part that moves with an element. `rest` is the position of the element at rest. */
type Mover = { el: HTMLElement; group: Group; rest: Box };

/**
 * A 3D cable. `paths` is its SVG path, and `d` is the last value of that path. `sway` and `speed`
 * control how it swings.
 */
type Loom = { paths: SVGPathElement; group: Group; d: string; pts: Vector3[]; sway: number; speed: number; color: string };

/**
 * Draws the 3D rack behind the flat rack.
 *
 * @param rack - The flat rack element.
 * @returns A function that removes the 3D rack.
 */
export function rack3d(rack: HTMLElement) {
    // Do this check first. Without WebGL, three.js writes an error to the console.
    if (!document.createElement("canvas").getContext("webgl2")) return () => { };
    const canvas = document.createElement("canvas");
    canvas.className = "rack-3d";
    canvas.setAttribute("aria-hidden", "true");
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    renderer.setClearColor(0, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    // ---------- surfaces: almost all are matte ----------
    const lines = layerLines(), speck = grain(), dust = wear(), cloth = weave();
    const mats = new Map<string, MeshStandardMaterial>();
    /** Returns the material for `key`. It makes the material on the first call. */
    const mat = (key: string, p: MeshStandardMaterialParameters) =>
        mats.get(key) ?? mats.set(key, new MeshStandardMaterial({ roughness: 0.86, metalness: 0, ...p })).get(key)!;
    // The materials of the rack. pla is the white printed plastic, and hole is the dark color in
    // each opening.
    const pla = () => mat("pla", { color: "#eeebe4", map: dust, bumpMap: lines, bumpScale: 0.9, roughness: 0.78 });
    const black = (c = "#2a2c2f") => mat(`black${c}`, { color: c, bumpMap: speck, bumpScale: 0.8 });
    const hole = () => mat("hole", { color: "#060606", roughness: 1 });
    const brass = () => mat("brass", { color: "#c49a52", metalness: 0.75, roughness: 0.45 });
    const steel = () => mat("steel", { color: "#2b2b2d", metalness: 0.55, roughness: 0.55 });
    const alloy = () => mat("alloy", { color: "#8d9096", metalness: 0.45, roughness: 0.55 }); // metal around the ports

    // ---------- the camera and the room's light ----------
    const scene = new Scene();
    const camera = new PerspectiveCamera();
    const sky = new HemisphereLight("#fff6ea", "#8a7f86", 1.5);
    const sun = new DirectionalLight("#fff1de", 1.9); // from the upper left
    const fill = new DirectionalLight("#dfe6ff", 0.35);
    sun.castShadow = true;
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
    sun.shadow.mapSize.setScalar(isNarrow() ? 1024 : 2048);
    scene.add(sky, sun, sun.target, fill);

    let W = 0, H = 0;
    // X and Y change rack pixels into the 3D world, where 0 is the center.
    const X = (px: number) => px - W / 2;
    const Y = (py: number) => H / 2 - py;

    // ---------- shapes ----------
    /** Draws a rectangle with round corners. */
    const rounded = (w: number, h: number, r: number, shape = new Shape(), x = 0, y = 0) => {
        r = Math.min(r, w / 2, h / 2);
        shape.moveTo(x + r, y);
        shape.lineTo(x + w - r, y);
        shape.quadraticCurveTo(x + w, y, x + w, y + r);
        shape.lineTo(x + w, y + h - r);
        shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        shape.lineTo(x + r, y + h);
        shape.quadraticCurveTo(x, y + h, x, y + h - r);
        shape.lineTo(x, y + r);
        shape.quadraticCurveTo(x, y, x + r, y);
        return shape;
    };

    /** Adds an object to the scene or to a group. */
    const add = (to: Group | Scene, geo: BufferGeometry, m: MeshStandardMaterial, x: number, y: number, z: number) => {
        const mesh = new Mesh(geo, m);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        to.add(mesh);
        return mesh;
    };

    /**
     * Adds a plate with bevels.
     *
     * @param to - The parent of the plate.
     * @param b - The rectangle of the plate.
     * @param depth - The thickness.
     * @param front - The z position of the front surface.
     * @param m - The material.
     * @param r - The corner radius.
     * @param holes - The rectangles to cut through the plate.
     */
    function slab(to: Group | Scene, b: Box, depth: number, front: number, m: MeshStandardMaterial, r = 3, holes: Box[] = []) {
        const bevel = Math.min(1.4, depth / 3, b.w / 6, b.h / 6);
        const shape = rounded(b.w - bevel * 2, b.h - bevel * 2, r, new Shape(), X(b.x) + bevel, Y(b.y + b.h) + bevel);
        for (const h of holes) shape.holes.push(rounded(h.w, h.h, 2, new Shape(), X(h.x), Y(h.y + h.h)));
        const geo = new ExtrudeGeometry(shape, {
            depth: Math.max(0.1, depth - bevel * 2), bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5,
        });
        return add(to, geo, m, 0, 0, front - depth + bevel);
    }

    /** Adds a round part that points toward you. `cx` and `cy` are its center. */
    function puck(to: Group | Scene, cx: number, cy: number, r: number, depth: number, front: number, m: MeshStandardMaterial) {
        const geo = new CylinderGeometry(r * 0.9, r, depth, 20);
        geo.rotateX(Math.PI / 2);
        return add(to, geo, m, X(cx), Y(cy), front - depth / 2);
    }

    /** Adds a screw with a cross in its head. */
    function screw(to: Group | Scene, x: number, y: number, z: number) {
        puck(to, x, y, 4.2, 2.6, z + 2.6, steel());
        slab(to, { x: x - 2.4, y: y - 0.6, w: 4.8, h: 1.2 }, 0.6, z + 3, hole(), 0);
        slab(to, { x: x - 0.6, y: y - 2.4, w: 1.2, h: 4.8 }, 0.6, z + 3.05, hole(), 0);
    }

    // ---------- measuring the page's rack ----------
    /** Measures an element in its rest position. */
    const offset = (el: HTMLElement): Box => {
        let x = 0, y = 0;
        for (let n: HTMLElement | null = el; n && n !== rack; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
        return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    };
    /**
     * Measures an element in its position now, with its hops and lifts. `home` is the rectangle
     * of the rack, and `s` is its scale.
     */
    const live = (el: Element, home: DOMRect, s: number): Box => {
        const r = el.getBoundingClientRect();
        return { x: (r.left - home.left) / s, y: (r.top - home.top) / s, w: r.width / s, h: r.height / s };
    };
    /** Finds all the elements of the rack that agree with a selector. */
    const all = (sel: string) => [...rack.querySelectorAll<HTMLElement>(sel)];

    // ---------- the parts ----------
    /** Adds a jack: a frame, a dark hole and eight contacts. */
    function jackSocket(to: Group | Scene, b: Box, front: number) {
        const lip = 2.5;
        const outer = { x: b.x - lip, y: b.y - lip, w: b.w + lip * 2, h: b.h + lip * 2 };
        slab(to, outer, 7, front + 4, black("#3a3d42"), 2.5, [b]);
        slab(to, b, 2, front - 1, hole(), 1);
        for (let i = 0; i < 8; i++) {
            slab(to, { x: b.x + b.w * 0.22 + (i * b.w * 0.56) / 7, y: b.y + b.h - 6, w: 0.8, h: 4.5 }, 1, front, brass(), 0);
        }
    }

    /** Adds the back plate, the two rails with their holes, and the handles. */
    function frame() {
        const back = { x: 0, y: 40, w: W, h: H - 40 };
        slab(scene, back, 10, -26, black("#141416"), 6);
        for (const [sel, left] of [[".rail.l", true], [".rail.r", false]] as const) {
            const el = rack.querySelector<HTMLElement>(sel)!;
            const b = offset(el);
            slab(scene, b, 24, -2, black("#222326"), 5);
            for (let y = b.y + 9; y < b.y + b.h - 6; y += 18) {
                const cx = b.x + b.w / 2 + (left ? -0.5 : 0.5);
                puck(scene, cx, y, 4.6, 2, -0.6, brass());
                puck(scene, cx, y, 2.5, 1, 0.1, hole());
            }
        }
        for (const el of all(".rack-handle")) {
            const b = offset(el);
            slab(scene, { ...b, h: b.h + 8 }, 20, 4, pla(), 8);
        }
    }

    /** Adds the plates, with their holes and screws. */
    function plates() {
        for (const el of all(".plate")) {
            const b = offset(el);
            const bay = el.querySelector<HTMLElement>(".bay");
            const slots = el.querySelector<HTMLElement>(".slots");
            const cut: Box[] = [];
            if (bay) cut.push(offset(bay));
            if (slots) {
                const s = offset(slots);
                for (let x = 0; x < s.w; x += 32) cut.push({ x: s.x + x, y: s.y, w: Math.min(24, s.w - x), h: s.h });
            }
            slab(scene, b, 12, 0, pla(), 5, cut);
            for (const h of cut) slab(scene, h, 2, -22, hole(), 1);
            for (const x of [b.x + 12, b.x + b.w - 12]) for (const y of [b.y + 12, b.y + b.h - 12]) screw(scene, x, y, 0);
        }
    }

    /** Adds the switch and its jacks. */
    function switchPanel() {
        slab(scene, offset(rack.querySelector<HTMLElement>(".switch")!), 8, 5, black("#34373c"), 4);
        for (const el of all(".port .jack")) jackSocket(scene, offset(el), 6);
    }

    /** Adds the parts of a drive. */
    function node(g: Group, el: HTMLElement) {
        const b = offset(el);
        const accent = el.style.getPropertyValue("--accent") || "#888";
        slab(g, b, 30, 6, black("#222427"), 3);
        const top = offset(el.querySelector<HTMLElement>(".node-top")!);
        slab(g, { x: top.x + 2, y: top.y + 2, w: top.w - 4, h: top.h - 4 }, 2, 7.5, black("#2f3236"), 2);
        // The mesh. All the holes use the same geometry.
        const dot = new CylinderGeometry(2.1, 2.1, 1.2, 6);
        dot.rotateX(Math.PI / 2);
        for (let row = 0, y = top.y + 7; y < top.y + top.h - 6; y += 5, row++) {
            for (let x = top.x + 7 + (row % 2) * 3; x < top.x + top.w - 6; x += 6) add(g, dot, hole(), X(x), Y(y), 7.4).castShadow = false;
        }
        const band = offset(el.querySelector<HTMLElement>(".node-band")!);
        band.y -= band.h / 2; // the CSS moves the band by half its height with `translate`
        slab(g, band, 4, 11, mat(`band${accent}`, { color: accent, bumpMap: speck, bumpScale: 0.4, roughness: 0.7 }), 2);
        for (const u of el.querySelectorAll<HTMLElement>(".usb")) {
            const s = offset(u);
            slab(g, { x: s.x - 2, y: s.y - 2, w: s.w + 4, h: s.h + 4 }, 3, 8, alloy(), 1.5, [s]);
            slab(g, s, 1, 5.6, hole(), 1);
            slab(g, { x: s.x + 2.4, y: s.y + 1.5, w: 2.6, h: s.h - 3 }, 2, 7, black("#6b6f75"), 0.5);
        }
        for (const a of el.querySelectorAll<HTMLElement>(".audio")) {
            const s = offset(a);
            puck(g, s.x + s.w / 2, s.y + s.h / 2, 6, 3, 8.4, alloy());
            puck(g, s.x + s.w / 2, s.y + s.h / 2, 2.6, 1, 8.8, hole());
        }
        const p = offset(el.querySelector<HTMLElement>(".power")!);
        puck(g, p.x + p.w / 2, p.y + p.h / 2, 9.5, 3, 8.6, alloy());
        puck(g, p.x + p.w / 2, p.y + p.h / 2, 7, 3, 9.4, black("#141414"));
    }

    /** Adds the parts of the amplifier. */
    function amp(g: Group, el: HTMLElement) {
        slab(g, offset(el), 22, 12, black("#202022"), 6);
        const c = offset(el.querySelector<HTMLElement>(".grille-cloth")!);
        slab(g, { x: c.x - 2, y: c.y - 2, w: c.w + 4, h: c.h + 4 }, 4, 14, black("#101011"), 4, [c]);
        slab(g, c, 2, 13, mat("cloth", { color: "#fff", map: cloth, bumpMap: cloth, bumpScale: 1.2, roughness: 0.95 }), 2);
        for (const k of el.querySelectorAll<HTMLElement>(".knob")) {
            const s = offset(k);
            const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
            puck(g, cx, cy, 6.4, 9, 21, black("#2e2f32"));
            slab(g, { x: cx - 0.6, y: cy - 5.4, w: 1.2, h: 4 }, 0.8, 21.6, pla(), 0);
        }
    }

    /** Adds the parts of the Raspberry Pi unit. */
    function pi(g: Group, el: HTMLElement) {
        const b = offset(el);
        slab(g, b, 22, 10, black("#27292c"), 4);
        const v = offset(el.querySelector<HTMLElement>(".pi-vents")!);
        // The ventilation slots, as on the real rack.
        for (let x = v.x + 3; x < v.x + v.w - 4; x += 7) {
            slab(g, { x, y: v.y + 1, w: 2.6, h: v.h - 2 }, 1, 10.4, hole(), 1);
        }
        const o = offset(el.querySelector<HTMLElement>(".oled")!);
        slab(g, { x: o.x - 2, y: o.y - 2, w: o.w + 4, h: o.h + 4 }, 4, 12.5, black("#17181a"), 3, [o]);
        slab(g, o, 1, 10.8, mat("glass", { color: "#08090b", roughness: 0.5 }), 1);
    }

    /** Adds the body of the mixer and the slots of its faders. */
    function mixer(g: Group, el: HTMLElement) {
        slab(g, offset(el), 22, 10, black("#2b2c2f"), 6);
        for (const f of el.querySelectorAll<HTMLElement>(".fader")) {
            const s = offset(f);
            slab(g, { x: s.x + s.w / 2 - 2, y: s.y, w: 4, h: s.h }, 1, 10.5, hole(), 2);
        }
    }

    /** Adds the frame of the dot display. */
    function bottom() {
        const d = offset(rack.querySelector<HTMLElement>(".dots")!);
        slab(scene, { x: d.x - 6, y: d.y - 6, w: d.w + 12, h: d.h + 12 }, 8, 6, black("#222326"), 7, [d]);
        slab(scene, d, 2, 1.5, hole(), 4);
    }

    // ---------- parts that move ----------
    let movers: Mover[] = [];
    let jacks: Mover[] = [];
    let caps: { el: HTMLElement; mesh: Group; at: string }[] = [];

    /** Makes all the parts again. It runs at the start and when the size of the rack changes. */
    function build() {
        scene.children.filter((o) => o instanceof Mesh || o instanceof Group).forEach((o) => scrap(o as Group));
        W = rack.offsetWidth;
        H = rack.offsetHeight;
        movers = [];
        jacks = [];
        caps = [];
        loom.length = 0;
        fixtures = null;

        frame();
        plates();
        switchPanel();
        bottom();

        for (const el of all(".project-target, .mixer")) {
            const g = new Group();
            if (el.classList.contains("node")) node(g, el);
            else if (el.classList.contains("amp")) amp(g, el);
            else if (el.classList.contains("pi")) pi(g, el);
            else mixer(g, el);
            scene.add(g);
            movers.push({ el, group: g, rest: offset(el) });
        }
        for (const el of all(".rj45")) {
            const g = new Group();
            const front = el.closest(".node") ? 8 : el.closest(".amp") ? 13 : el.closest(".pi") ? 11 : 1;
            jackSocket(g, offset(el), front);
            scene.add(g);
            jacks.push({ el: el.closest<HTMLElement>(".project-target") ?? el, group: g, rest: offset(el.closest<HTMLElement>(".project-target") ?? el) });
        }
        for (const el of all(".fader-cap")) {
            const g = new Group();
            const s = offset(el);
            const color = el.style.background || "#888";
            slab(g, { x: W / 2 - s.w / 2, y: H / 2 - s.h / 2, w: s.w, h: s.h }, 9, 9, mat(`cap${color}`, { color, roughness: 0.75 }), 2);
            slab(g, { x: W / 2 - s.w / 2 + 2, y: H / 2 - 0.7, w: s.w - 4, h: 1.4 }, 1, 9.6, black("#333"), 0);
            scene.add(g);
            caps.push({ el, mesh: g, at: "" });
        }

        // Adjust the camera and the light to the rack.
        const h = H + PAD * 2, w = W + PAD * 2;
        camera.fov = (2 * Math.atan(h / 2 / FAR) * 180) / Math.PI;
        camera.aspect = w / h;
        camera.near = FAR - 400;
        camera.far = FAR + 200;
        camera.position.set(0, 0, FAR);
        camera.updateProjectionMatrix();
        sun.position.set(-420, 520, 620);
        fill.position.set(500, -100, 400);
        const sc = sun.shadow.camera;
        const reach = Math.hypot(w, h) / 2;
        sc.left = sc.bottom = -reach;
        sc.right = sc.top = reach;
        sc.near = 100;
        sc.far = 2000;
        sc.updateProjectionMatrix();
        canvas.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:${w}px;height:${h}px`;
        sharp = 0;
    }

    /** Removes an object and releases its memory. */
    function scrap(o: Group | Mesh) {
        o.traverse((c) => { if (c instanceof Mesh) c.geometry.dispose(); });
        scene.remove(o);
    }

    // ---------- cables, straps and hooks ----------
    const loom: Loom[] = [];
    let fixtures: Group | null = null;
    let fixtureKey = "";

    /**
     * Reads the SVG paths that `Cables.tsx` calculates, and makes a 3D cable for each path.
     *
     * @returns True if something changed.
     */
    function readCables() {
        const found = all(".cables .cable") as unknown as SVGGElement[];
        if (!found.length) return false;
        let changed = false;
        if (loom.length !== found.length) {
            found.forEach((el, i) => {
                const paths = el.querySelector<SVGPathElement>(".cable-edge")!;
                const color = paths.nextElementSibling!.getAttribute("stroke")!;
                const group = new Group();
                scene.add(group);
                loom[i] = { paths, group, d: "", pts: [], sway: 0, speed: 0, color };
            });
        }
        loom.forEach((c, i) => {
            const d = c.paths.getAttribute("d")!;
            if (d === c.d) return;
            c.d = d;
            const L = c.paths.getTotalLength();
            const n = Math.max(24, Math.round(L / 7));
            c.pts = Array.from({ length: n + 1 }, (_, k) => {
                const p = c.paths.getPointAtLength((L * k) / n);
                // Each cable has a different depth, so that cables do not cut into each other.
                const lift = Math.min(1, Math.min(k, n - k) / 6);
                return new Vector3(p.x, p.y, 10 + (CABLE_Z - 10 + i * 0.9) * lift + Math.sin(k / 5 + i) * 0.8 * lift);
            });
            shape(c);
            changed = true;
        });
        const key = [...rack.querySelectorAll(".cables .ring rect:first-child, .cables .strap")].map((e) => e.getAttribute("y") ?? e.getAttribute("transform")).join();
        if (key !== fixtureKey || !fixtures) {
            fixtureKey = key;
            hooks();
            changed = true;
        }
        return changed;
    }

    /** Makes the tube and the two plugs of a cable. */
    function shape(c: Loom) {
        for (const child of [...c.group.children]) { (child as Mesh).geometry.dispose(); c.group.remove(child); }
        const n = c.pts.length - 1;
        // The amount that each point can swing: 0 at the plugs, and the most in the middle.
        const pts = c.pts.map((p, k) => {
            const free = Math.max(0, Math.sin((Math.PI * k) / n)) ** 0.6 * // rounding can give a value below 0 at the last plug
                Math.abs(Math.sin(p.y / 56));
            const z = p.z + c.sway * free * 0.5;
            const k2 = (FAR - z) / FAR; // keeps the cable in line with the SVG path, as the camera sees it
            return new Vector3(X(p.x + c.sway * free) * k2, Y(p.y + Math.abs(c.sway) * free * 0.25) * k2, z);
        });
        const jacket = mat(`cable${c.color}`, { color: c.color, bumpMap: speck, bumpScale: 0.5, roughness: 0.72 });
        const curve = new CatmullRomCurve3(pts, false, "centripetal");
        add(c.group, new TubeGeometry(curve, n * 2, 2.5, 8), jacket, 0, 0, 0);

        // The plugs: a clear body, gold contacts and a rubber boot.
        for (const [p, down] of [[c.pts[0], -1], [c.pts[n], c.pts[n].y < c.pts[n - 3].y ? -1 : 1]] as const) {
            const into = down === -1 ? 1 : -1; // direction of the boot: 1 is down the screen
            const face = p.y - into * BOOT; // where the plug touches the jack
            const z = 12;
            const boot = new CylinderGeometry(into > 0 ? 4.6 : 3, into > 0 ? 3 : 4.6, BOOT, 10);
            add(c.group, boot, jacket, X(p.x), Y(face + into * (BOOT / 2 + 1)), z);
            for (const r of [3.5, 6.5]) add(c.group, new CylinderGeometry(4.8 - r / 6, 4.8 - r / 6, 1, 10), jacket, X(p.x), Y(face + into * r), z);
            const clear = mat("clear", { color: "#dfe6e2", transparent: true, opacity: 0.55, roughness: 0.35 });
            slab(c.group, { x: p.x - 5.5, y: into > 0 ? face - 8 : face - 2, w: 11, h: 10 }, 8, z + 4, clear, 1.5).castShadow = false;
            for (let i = 0; i < 4; i++) slab(c.group, { x: p.x - 3.6 + i * 2.2, y: into > 0 ? face - 7 : face + 2, w: 0.9, h: 5 }, 1, z + 2, brass(), 0);
        }
    }

    /** Makes the hooks and the straps that hold the cables. */
    function hooks() {
        if (fixtures) scrap(fixtures);
        fixtures = new Group();
        scene.add(fixtures);
        for (const r of rack.querySelectorAll<SVGRectElement>(".cables .ring rect:first-child")) {
            const b = { x: r.x.baseVal.value, y: r.y.baseVal.value, w: r.width.baseVal.value, h: r.height.baseVal.value };
            slab(fixtures, b, 6, CABLE_Z + 14, black("#1b1c1e"), 4.5);
            slab(fixtures, { x: b.x + b.w - 9, y: b.y + 1, w: 8, h: b.h - 2 }, CABLE_Z + 10, CABLE_Z + 10, black("#1b1c1e"), 3);
        }
        const velcro = mat("velcro", { color: "#72b93c", bumpMap: speck, bumpScale: 2, roughness: 1 });
        for (const g of rack.querySelectorAll<SVGGElement>(".cables .strap")) {
            const at = g.transform.baseVal.consolidate()!.matrix;
            const [main, tab] = [...g.querySelectorAll("rect")];
            for (const [r, front] of [[main, CABLE_Z + 10], [tab, CABLE_Z + 12]] as const) {
                slab(fixtures, { x: at.e + r.x.baseVal.value, y: at.f + r.y.baseVal.value, w: r.width.baseVal.value, h: r.height.baseVal.value }, 5, front, velcro, 3);
            }
        }
    }

    // The mouse makes a cable swing when it moves across the cable.
    let px = 0; // the last x position of the mouse
    /** Finds the cables near the mouse and gives them speed. */
    const brush = (e: PointerEvent) => {
        const home = rack.getBoundingClientRect();
        const s = home.width / W;
        const x = (e.clientX - home.left) / s, y = (e.clientY - home.top) / s;
        const dx = x - px;
        px = x;
        if (reducedMotion() || e.pointerType !== "mouse") return;
        for (const c of loom) {
            if (c.pts.some((p) => Math.abs(p.x - x) < 7 && Math.abs(p.y - y) < 7)) c.speed += Math.max(-60, Math.min(60, dx * 8));
        }
    };

    // ---------- drawing ----------
    // sharp: the pixel ratio now. lit: the lights of the last frame. visible: the rack is in
    // view. stale: the next frame must draw.
    let sharp = 0, lit = "", visible = true, frameId = 0, last = 0, stale = true;

    /**
     * Adjusts the light of the scene to the light of the page. The colors of the rack change only
     * a little.
     */
    function relight() {
        const { a, b, t } = getBlend();
        const key = `${a} ${b} ${t.toFixed(2)}`;
        if (key === lit) return;
        lit = key;
        const tint = new Color(lights[a].field).lerp(new Color(lights[b].field), t);
        sky.groundColor.set("#8a857f").lerp(tint, 0.6);
        fill.color.set("#ffffff").lerp(tint, 0.5);
        /** Returns the brightness of the scene for a light. */
        const dim = (i: number) => (lights[i].id === "off" ? 0.62 : 1);
        const level = dim(a) + (dim(b) - dim(a)) * t;
        sun.intensity = 1.9 * level;
        sky.intensity = 1.5 * level;
        stale = true;
    }

    /** Runs for each frame of the browser. It draws only if something changed. */
    function step(now: number) {
        frameId = requestAnimationFrame(step);
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!visible) return;
        relight();
        if (readCables()) stale = true;

        const home = rack.getBoundingClientRect();
        const s = home.width / W;
        if (!s) return;
        for (const m of [...movers, ...jacks]) {
            const b = live(m.el, home, s);
            const x = Math.round((b.x - m.rest.x) * 4) / 4, y = Math.round((m.rest.y - b.y) * 4) / 4;
            if (x !== m.group.position.x || y !== m.group.position.y) { m.group.position.set(x, y, 0); stale = true; }
        }
        for (const c of caps) {
            const b = live(c.el, home, s);
            const at = `${Math.round(b.x * 2)} ${Math.round(b.y * 2)}`;
            if (at === c.at) continue;
            c.at = at;
            c.mesh.position.set(X(b.x + b.w / 2), Y(b.y + b.h / 2), 10);
            stale = true;
        }
        for (const c of loom) {
            if (!c.sway && !c.speed) continue;
            c.speed += (-c.sway * 160 - c.speed * 5) * dt; // a spring with damping
            c.sway += c.speed * dt;
            if (Math.abs(c.sway) < 0.05 && Math.abs(c.speed) < 0.5) c.sway = c.speed = 0;
            shape(c);
            stale = true;
        }

        // After the rack stops its zoom, draw at the size that it has on the screen.
        if (!rack.style.willChange || !sharp) {
            const most = (isNarrow() ? 2048 : 3000) / Math.max(W + PAD * 2, H + PAD * 2);
            const want = Math.min(most, Math.max(1, s * Math.min(devicePixelRatio, 2)));
            if (Math.abs(want - sharp) > 0.05) {
                sharp = want;
                renderer.setPixelRatio(sharp);
                renderer.setSize(W + PAD * 2, H + PAD * 2, false);
                stale = true;
            }
        }
        if (!stale) return;
        stale = false;
        renderer.render(scene, camera);
        rack.classList.add("is-3d");
        canvas.dataset.drawn = "";
    }

    // If the browser loses the WebGL context, show the flat rack again.
    const lost = () => rack.classList.remove("is-3d");
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", () => { stale = true; });

    rack.prepend(canvas);
    build();
    // When the visitor leaves the page, the size becomes 0 before the cleanup runs. Do not build then,
    // because three.js cannot cut a hole that has no size.
    const ro = new ResizeObserver(() => { if (rack.offsetWidth && (rack.offsetWidth !== W || rack.offsetHeight !== H)) build(); });
    ro.observe(rack);
    const io = new IntersectionObserver((seen) => { visible = seen[seen.length - 1].isIntersecting; }, { rootMargin: "100px" }); // use only the last entry
    io.observe(rack);
    rack.addEventListener("pointermove", brush);
    frameId = requestAnimationFrame(step);

    return () => {
        cancelAnimationFrame(frameId);
        ro.disconnect();
        io.disconnect();
        rack.removeEventListener("pointermove", brush);
        canvas.removeEventListener("webglcontextlost", lost);
        rack.classList.remove("is-3d");
        scene.children.filter((o) => o instanceof Mesh || o instanceof Group).forEach((o) => scrap(o as Group));
        mats.forEach((m) => m.dispose());
        [lines, speck, dust, cloth].forEach((t) => t.dispose());
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
    };
}
