import gsap from "gsap";
import { getActive } from "./active";
import { reducedMotion } from "./screen";

// ---------- "you can click me" ----------
// Right after the rack lands, everything on it that opens something hops at
// uneven times, like it can't sit still. After that one of them hops now and
// then, until you point at or press one. Then they've made their point.

const listeners = new Map<string, Set<(y: number) => void>>();
export function onHop(id: string, fn: (y: number) => void) { // the cables ride along (Cables.tsx)
    const set = listeners.get(id) ?? new Set();
    listeners.set(id, set.add(fn));
    return () => { set.delete(fn); };
}

let learned = false; // for the rest of the visit
const between = (a: number, b: number) => a + Math.random() * (b - a);

function hop(el: HTMLElement) {
    const id = el.dataset.project ?? "";
    if (getActive() === id) return;
    const s = { y: 0 }, h = between(9, 17);
    const draw = () => {
        el.style.translate = `0 ${s.y}px`;
        listeners.get(id)?.forEach((fn) => fn(s.y));
    };
    gsap.timeline({ onUpdate: draw })
        .to(s, { y: -h, duration: 0.15, ease: "power2.out" })
        .to(s, { y: 0, duration: 0.17, ease: "power2.in" })
        .to(s, { y: -h * 0.32, duration: 0.09, ease: "power2.out" })
        .to(s, { y: 0, duration: 0.1, ease: "power2.in" });
}

export function startHops(rack: HTMLElement, inView: () => boolean) {
    if (learned || reducedMotion()) return () => { };
    const all = [...rack.querySelectorAll<HTMLElement>(".project-target")];
    const ports = [...rack.querySelectorAll<HTMLElement>(".port")];
    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => {
        const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms);
        timers.add(t);
    };
    const shuffled = () => all.map((el) => [Math.random(), el] as const).sort((a, b) => a[0] - b[0]).map(([, el]) => el);

    let at = 250;
    for (let round = 0; round < 2; round++) {
        for (const el of shuffled()) {
            later(at, () => { if (inView()) hop(el); });
            at += between(90, 380); // uneven on purpose
        }
        at += 350;
    }
    // the ports are buttons too, so their lights run along the row
    ports.forEach((p, i) => later(500 + i * 90, () => p.classList.add("is-firing")));

    const now = () => later(between(3500, 7000), () => {
        if (inView()) hop(all[Math.floor(Math.random() * all.length)]);
        now();
    });
    later(at, now);

    const stop = () => {
        timers.forEach((t) => window.clearTimeout(t));
        timers.clear();
        rack.removeEventListener("pointerover", over);
        rack.removeEventListener("pointerdown", over);
    };
    const over = (e: PointerEvent) => {
        if (e.type === "pointerover" && e.pointerType !== "mouse") return;
        if (!(e.target as HTMLElement).closest(".project-target")) return;
        learned = true;
        stop();
    };
    rack.addEventListener("pointerover", over);
    rack.addEventListener("pointerdown", over);
    return stop;
}
