// Everything you can see on the boot screen, as 3D objects: the switch, the
// brush panel, the plugs and the cables, lit from the upper left.

import {
    AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color,
    CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh,
    MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Path, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
    Plane, PMREMGenerator, Quaternion, RepeatWrapping, SRGBColorSpace, Scene, ShadowMaterial, Shape, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3,
    WebGLRenderer, type Material,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Cable, Hair } from "./patchbay";

const PORTS = 8;
const PORT_X = (i: number) => 46 + i * 44;
const SLOT = 238;
const FAR = 1100;   // camera distance: fixed, so every screen (and the still picture) sees the same view
const TILT = 0.19;  // you look down on it a little, so tops and depth show
const RING = 14;    // corners round a cable
const ALONG = 70;   // slices along a cable
const RADIUS = 5.6;

// drawing units (y down) to the 3D world (y up), centered
const at = (x: number, y: number, z = 0) => new Vector3(x - 200, 145 - y, z);

export function bay(canvas: HTMLCanvasElement, still: boolean) {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setClearColor(0, 0);
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 10, 9000);
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture; // reflections
    scene.environmentIntensity = 0.42;

    const sun = new DirectionalLight(0xffffff, 1.5);
    sun.position.set(-170, 260, 420);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -280, right: 280, top: 220, bottom: -220, near: 50, far: 1000 });
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.6; // no shimmer on faces the light only grazes
    scene.add(sun);

    const style = getComputedStyle(document.documentElement);
    const color = (name: string) => new Color(style.getPropertyValue(name).trim());
    const jacket = color("--field").lerp(color("--ink"), 0.44) // cables are a deeper shade of the page,
        .lerp(new Color("#8b7a66"), 0.2);                            // gone dull and a bit brown with use

    const materials: Material[] = [];
    const keep = <T extends Material>(m: T) => { materials.push(m); return m; };
    const std = (c: Color | string, roughness: number, metalness = 0) => keep(new MeshStandardMaterial({ color: c, roughness, metalness }));
    // old PVC: matte, grubby and scuffed
    const grime = new CanvasTexture(wear());
    grime.wrapS = grime.wrapT = RepeatWrapping;
    grime.colorSpace = SRGBColorSpace;
    const rubber = keep(new MeshStandardMaterial({ color: jacket, map: grime, bumpMap: grime, bumpScale: 0.6, roughness: 0.82 }));
    const steel = std("#4a4c52", 0.36, 0.75);
    const dark = std("#202125", 0.55, 0.4);
    const black = std("#050506", 0.9);
    const chrome = std("#d7d9de", 0.22, 0.95);
    const gold = std("#d9a93a", 0.28, 0.9);
    const clear = keep(new MeshPhysicalMaterial({ color: "#e6dcbc", roughness: 0.32, transparent: true, opacity: 0.45, depthWrite: false }));

    const add = (geometry: BufferGeometry, material: Material, where: Vector3, parent: Scene | Group = scene) => {
        const mesh = new Mesh(geometry, material);
        mesh.position.copy(where);
        mesh.castShadow = material !== clear;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    };

    // a flat shape in drawing units
    const rect = <T extends Path>(path: T, x: number, y: number, w: number, h: number, r: number) => {
        const x0 = x - 200, x1 = x0 + w, y1 = 145 - y, y0 = y1 - h;
        path.moveTo(x0 + r, y0);
        path.lineTo(x1 - r, y0); path.quadraticCurveTo(x1, y0, x1, y0 + r);
        path.lineTo(x1, y1 - r); path.quadraticCurveTo(x1, y1, x1 - r, y1);
        path.lineTo(x0 + r, y1); path.quadraticCurveTo(x0, y1, x0, y1 - r);
        path.lineTo(x0, y0 + r); path.quadraticCurveTo(x0, y0, x0 + r, y0);
        return path;
    };
    // a plate with rounded, bevelled edges; its front face ends up at `front`
    const plate = (shape: Shape, depth: number, front: number, material: Material, bevel = 1.4) => add(
        new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 }),
        material, new Vector3(0, 0, front - depth - bevel),
    );

    // A cable doesn't exist until it has come through the brush: everything behind
    // this plane is left out. It leans back going up, clear of the plugs in the jacks.
    const lean = new Vector3(0, 0.15, 1), slot = at(200, SLOT + 4, -4);
    const hidden = new Plane().setFromNormalAndCoplanarPoint(lean.normalize(), slot);
    // and nothing hangs out below the slot, where a fat boot would poke through the panel
    const under = new Plane(new Vector3(0, 1, 0), -at(200, SLOT + 9).y);
    for (const m of [rubber, gold, clear]) Object.assign(m, { clippingPlanes: [hidden, under], clipShadows: true });

    // ---------- the switch ----------
    const face = rect(new Shape(), 5, 29, 390, 114, 7);
    for (let i = 0; i < PORTS; i++) face.holes.push(rect(new Path(), PORT_X(i) - 16.5, 75, 33, 36, 2));
    plate(face, 22, 0, steel);
    plate(rect(new Shape(), 8, 32, 384, 108, 4), 6, -24, black, 0.5);
    plate(rect(new Shape(), 16, 40, 368, 30, 3), 1, 2.2, dark, 0.6); // strip the lights sit on
    for (let i = 0; i < PORTS; i++) {
        const bezel = rect(new Shape(), PORT_X(i) - 19, 72.5, 38, 41, 3);
        bezel.holes.push(rect(new Path(), PORT_X(i) - 16, 75.5, 32, 35, 2));
        plate(bezel, 1.5, 3, chrome, 0.8);
        // the inside of the jack is dark
        const liner = rect(new Shape(), PORT_X(i) - 16.4, 75.1, 32.8, 35.8, 2);
        liner.holes.push(rect(new Path(), PORT_X(i) - 15, 76.5, 30, 33, 1));
        plate(liner, 20, -1, black, 0.1);
        for (let k = 0; k < 8; k++) add(new BoxGeometry(1.2, 8, 1.2), gold, at(PORT_X(i) - 8.75 + k * 2.5, 80, -19));
    }

    // ---------- the brush panel ----------
    const front = rect(new Shape(), 5, 212, 390, 54, 6);
    front.holes.push(rect(new Path(), 21, SLOT - 12, 358, 24, 3));
    plate(front, 10, 0, steel);
    plate(rect(new Shape(), 12, 218, 376, 42, 3), 3, -36, black, 0.5);
    const trim = rect(new Shape(), 18, SLOT - 15, 364, 30, 5);
    trim.holes.push(rect(new Path(), 22, SLOT - 11, 356, 22, 3));
    plate(trim, 1.5, 3, chrome, 0.8);

    const screw = new CylinderGeometry(3.6, 3.6, 3, 20).rotateX(Math.PI / 2);
    for (const [x, y] of [[12, 37], [388, 37], [12, 134], [388, 134], [11, SLOT], [389, SLOT]]) {
        add(screw, chrome, at(x, y, 2));
        add(new BoxGeometry(5, 1.1, 1), black, at(x, y, 3.8));
    }

    // ---------- printing and lights ----------
    const textures: CanvasTexture[] = [grime];
    const paint = (size: number, draw: (c: CanvasRenderingContext2D) => void) => {
        const el = document.createElement("canvas");
        el.width = el.height = size;
        draw(el.getContext("2d")!);
        const t = new CanvasTexture(el);
        textures.push(t);
        return t;
    };
    for (let i = 0; i < PORTS; i++) {
        const map = paint(64, (c) => {
            c.fillStyle = "#d4d6da"; c.textAlign = "center"; c.textBaseline = "middle";
            c.font = '600 46px "Archivo Variable", sans-serif';
            c.fillText(String(i + 1), 32, 34);
        });
        const label = keep(new MeshBasicMaterial({ map, transparent: true }));
        add(new PlaneGeometry(13, 13), label, at(PORT_X(i), 49, 3.6)).castShadow = false;
        add(new PlaneGeometry(11, 11), label, at(PORT_X(i), 257, 0.4)).castShadow = false;
    }
    const halo = paint(64, (c) => {
        const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
        g.addColorStop(0, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    });
    const leds = Array.from({ length: PORTS }, (_, i) => [["#3dff85", -9], ["#ffae2b", 9]].map(([hex, dx]) => {
        const lens = keep(new MeshStandardMaterial({ color: "#2a2b2f", roughness: 0.25, emissive: hex as string, emissiveIntensity: 0 }));
        add(new BoxGeometry(10, 7, 4), lens, at(PORT_X(i) + (dx as number), 62, 3.5));
        const glow = keep(new SpriteMaterial({ map: halo, color: hex as string, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
        const sprite = new Sprite(glow);
        sprite.position.copy(at(PORT_X(i) + (dx as number), 62, 7));
        sprite.scale.set(24, 20, 1);
        scene.add(sprite);
        return { lens, glow };
    }));

    // the page behind only shows the shadows
    add(new PlaneGeometry(1600, 1600), keep(new ShadowMaterial({ opacity: 0.2 })), new Vector3(0, 0, -44)).castShadow = false;

    // ---------- plugs ----------
    // molded boot, turned on a lathe: y 0 is where it meets the clear plug
    const boot = new LatheGeometry(
        [[0.01, 0], [10.6, 0], [11.6, -1.5], [11.6, -15], [10.4, -19], [8, -25], [7, -34], [0.01, -34]].map(([r, y]) => new Vector2(r, y)).reverse(),
        28,
    );
    const rib = new TorusGeometry(11.6, 0.8, 8, 28).rotateX(Math.PI / 2);
    const smallRib = new TorusGeometry(7.5, 0.6, 8, 24).rotateX(Math.PI / 2);
    function plug(rubber: Material) {
        const g = new Group();
        add(boot, rubber, new Vector3(), g);
        for (const y of [-5, -9, -13]) add(rib, rubber, new Vector3(0, y, 0), g);
        for (const y of [-26, -30]) add(smallRib, rubber, new Vector3(0, y, 0), g);
        for (let k = 0; k < 8; k++) {
            add(new BoxGeometry(1.1, 9, 1.1), gold, new Vector3(-7.7 + k * 2.2, 14, 5), g);
            add(new BoxGeometry(1, 11, 1), rubber, new Vector3(-7.7 + k * 2.2, 5, 1), g); // the wires you can see inside
        }
        add(new BoxGeometry(20, 20, 13), clear, new Vector3(0, 10, 0), g);
        add(new BoxGeometry(9, 15, 1.4), clear, new Vector3(0, 7, 8.6), g).rotation.x = 0.16; // the latch
        scene.add(g);
        return g;
    }

    // ---------- cables ----------
    // a tube whose points move every frame, so it's filled in by hand
    function tube(skin: Material, i: number) {
        const geometry = new BufferGeometry();
        const count = (ALONG + 1) * (RING + 1);
        geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
        geometry.setAttribute("normal", new BufferAttribute(new Float32Array(count * 3), 3));
        const index: number[] = [];
        for (let a = 0; a < ALONG; a++) for (let r = 0; r < RING; r++) {
            const i = a * (RING + 1) + r, j = i + RING + 1;
            index.push(i, i + 1, j, j, i + 1, j + 1);
        }
        geometry.setIndex(index);
        const uv = new Float32Array(count * 2);
        for (let a = 0, n = 0; a <= ALONG; a++) for (let r = 0; r <= RING; r++) {
            uv[n++] = r / RING + i * 0.29; // every cable is worn in different places
            uv[n++] = (a / ALONG) * 0.55 + i * 0.37;
        }
        geometry.setAttribute("uv", new BufferAttribute(uv, 2));
        const mesh = add(geometry, skin, new Vector3());
        mesh.frustumCulled = false;
        return mesh;
    }
    const side = new Vector3(), over = new Vector3(), normal = new Vector3();
    function shape(mesh: Mesh, cable: Cable) {
        const curve = new CatmullRomCurve3(cable.points.map((p) => at(p.x, p.y, p.z)));
        const position = mesh.geometry.getAttribute("position") as BufferAttribute;
        const normals = mesh.geometry.getAttribute("normal") as BufferAttribute;
        side.set(1, 0, 0);
        for (let a = 0, i = 0; a <= ALONG; a++) {
            const u = a / ALONG, p = curve.getPoint(u), t = curve.getTangent(u);
            // carry the same "sideways" down the cable so it never twists
            side.addScaledVector(t, -side.dot(t)).normalize();
            over.crossVectors(t, side);
            for (let r = 0; r <= RING; r++, i++) {
                const angle = (r / RING) * Math.PI * 2;
                normal.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(over, Math.sin(angle));
                normals.setXYZ(i, normal.x, normal.y, normal.z);
                position.setXYZ(i, p.x + normal.x * RADIUS, p.y + normal.y * RADIUS, p.z + normal.z * RADIUS);
            }
        }
        position.needsUpdate = normals.needsUpdate = true;
    }

    const made = new Map<Cable, { plug: Group; tube: Mesh }>();

    // get the cables' shaders ready now, so the first one doesn't stall the page
    const spare = [plug(rubber), tube(rubber, 0)];
    renderer.compile(scene, camera);
    scene.remove(...spare);
    spare[1].traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });

    // ---------- bristles ----------
    const fiber = new CylinderGeometry(0.35, 0.85, 1, 5).translate(0, 0.5, 0); // grows from its root
    let brush: InstancedMesh | null = null;
    const turn = new Quaternion(), grow = new Matrix4(), from = new Vector3(), along = new Vector3(), thick = new Vector3(), up = new Vector3(0, 1, 0);
    function comb(hairs: Hair[]) {
        if (!brush) {
            brush = new InstancedMesh(fiber, std("#ffffff", 0.62, 0), hairs.length);
            brush.frustumCulled = false;
            brush.receiveShadow = true;
            const shades = ["#050608", "#121318", "#34363f"].map((c) => new Color(c));
            hairs.forEach((_, i) => brush!.setColorAt(i, shades[(i * 7) % 3]));
            scene.add(brush);
        }
        hairs.forEach((h, i) => {
            const way = h.up ? 1 : -1, root = SLOT - way * 11.5;
            // upper bristles sit behind the cables, lower ones in front; both lean away from them
            const z = (h.up ? -9 : -1.5) + ((i * 13) % 5) * 0.7;
            from.copy(at(h.x, root, z));
            const length = h.len + 1.5;
            along.copy(at(h.x + h.lean + h.dx, root + way * (length - h.lift * (h.up ? 1 : -0.35)), z + (h.up ? -0.5 : 1) * Math.abs(h.dx))).sub(from);
            const l = along.length();
            turn.setFromUnitVectors(up, along.divideScalar(l));
            grow.compose(from, turn, thick.set(1, l, 1));
            brush!.setMatrixAt(i, grow);
        });
        brush.instanceMatrix.needsUpdate = true;
    }

    // ---------- the frame ----------
    const dir = new Vector3();
    return {
        resize() {
            const w = canvas.clientWidth, h = canvas.clientHeight;
            renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
            renderer.setSize(w, h, false);
            const unit = Math.min(w * 0.95, 760) / 400; // screen pixels per drawing unit
            camera.fov = (2 * Math.atan(h / unit / 2 / FAR) * 180) / Math.PI;
            camera.aspect = w / h;
            camera.position.set(0, FAR * Math.sin(TILT), FAR * Math.cos(TILT));
            camera.lookAt(0, 0, 0);
            camera.setViewOffset(w, h, 0, h * 0.03, w, h);
        },
        /** Draws a frame and says how many ports have their lights on. */
        draw(time: number, cables: Cable[], hairs: Hair[]) {
            // cables that were taken down (a resize) go from the scene too
            for (const [c, parts] of made) if (!cables.includes(c)) { scene.remove(parts.plug, parts.tube); parts.tube.geometry.dispose(); made.delete(c); }
            let lit = 0;
            for (const c of cables) {
                let parts = made.get(c);
                if (!parts) {
                    // some have seen more sun than others
                    const skin = keep(rubber.clone());
                    skin.color.offsetHSL(0, -0.03 * (c.i % 3), ((c.i * 5) % 7 - 3) * 0.014);
                    made.set(c, (parts = { plug: plug(skin), tube: tube(skin, c.i) }));
                }
                parts.plug.position.copy(at(c.tip.x, c.tip.y, c.tip.z));
                dir.set(c.dir.x, -c.dir.y, c.dir.z).normalize();
                parts.plug.quaternion.setFromUnitVectors(up, dir);
                shape(parts.tube, c);

                const since = time - c.clicked - 0.07;
                if (!c.clicked || since < 0) continue;
                lit++;
                leds[c.i].forEach(({ lens, glow }, n) => {
                    const s = since - n * 0.06;
                    let on = 0;
                    if (s >= 0) {
                        if (still) on = 1;
                        else if (s < 0.32) on = Math.floor(s / 0.045) % 2 ? 0.08 : 1; // flicker on
                        else {
                            // then traffic: a different rhythm on every port
                            const beat = Math.floor(s / (n ? 0.046 : 0.68) + c.i * 7);
                            on = n ? ((beat * 7919 + c.i) % 11 > 3 ? 1 : 0.15) : beat % 9 === 0 ? 0.3 : 1;
                        }
                    }
                    lens.emissiveIntensity = on * 1.5;
                    glow.opacity = on * 0.6;
                });
            }
            comb(hairs);
            renderer.render(scene, camera);
            return lit;
        },
        dispose() {
            scene.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
            materials.forEach((m) => m.dispose());
            textures.forEach((t) => t.dispose());
            scene.environment?.dispose();
            room.dispose();
            pmrem.dispose();
            renderer.dispose();
            renderer.forceContextLoss(); // phones only allow a few of these; give it back
        },
    };
}

// Years of use, painted once: smudges, speckled dirt, scuffs along the jacket
// and creases across it. Multiplied over the cable color.
function wear() {
    const el = document.createElement("canvas");
    el.width = 256;
    el.height = 512;
    const c = el.getContext("2d")!;
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = "#f1eee8";
    c.fillRect(0, 0, 256, 512);
    for (let n = 0; n < 70; n++) {
        const x = random() * 256, y = random() * 512, r = 10 + random() * 46;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(74,58,40,${0.12 + random() * 0.22})`);
        g.addColorStop(1, "rgba(74,58,40,0)");
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let n = 0; n < 2600; n++) {
        c.fillStyle = `rgba(40,30,22,${random() * 0.45})`;
        c.fillRect(random() * 256, random() * 512, 1 + random() * 2, 1 + random() * 2);
    }
    const line = (x: number, y: number, dx: number, dy: number, style: string, width: number) => {
        c.strokeStyle = style;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + dx, y + dy);
        c.stroke();
    };
    for (let n = 0; n < 130; n++) {
        const light = random() < 0.5;
        line(random() * 256, random() * 512, (random() - 0.5) * 12, 6 + random() * 40,
            light ? `rgba(255,255,255,${0.35 + random() * 0.5})` : `rgba(38,28,20,${0.2 + random() * 0.35})`, 0.6 + random() * 1.8);
    }
    for (let n = 0; n < 22; n++) {
        const x = random() * 256, y = random() * 512;
        line(x, y, 30 + random() * 90, (random() - 0.5) * 8, "rgba(45,34,24,.45)", 1 + random() * 1.5);
    }
    return el;
}
