import gsap from "gsap";
import { getActive } from "./active";
import { reducedMotion } from "./screen";

/**
 * Small hops that show which parts of the rack open something.
 *
 * After the rack comes in, each project hops at irregular times. After that, one project hops at
 * intervals. The hops stop when the visitor points at a project or touches one.
 */

// The functions that get the height of each hop, by project id.
const listeners = new Map<string, Set<(y: number) => void>>();

/**
 * Calls `fn` with the height of each hop of a project, in px. The cables use it (`Cables.tsx`).
 * Returns a function that removes the listener.
 */
export function onHop(id: string, fn: (y: number) => void) {
    const set = listeners.get(id) ?? new Set();
    listeners.set(id, set.add(fn));
    return () => { set.delete(fn); };
}

let learned = false; // true after the visitor points at a project; stays true for the visit
/** Returns a random number between `a` and `b`. */
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Makes one part hop, with a small second hop. The active project does not hop. */
function hop(el: HTMLElement) {
    const id = el.dataset.project ?? "";
    if (getActive() === id) return;
    const s = { y: 0 }, h = between(9, 17);
    /** Moves the part and its cable. */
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

/**
 * Starts the hops.
 *
 * @param rack - The rack element.
 * @param inView - Returns true while the visitor can see the rack.
 * @returns A function that stops the hops.
 */
export function startHops(rack: HTMLElement, inView: () => boolean) {
    if (learned || reducedMotion()) return () => { };
    const all = [...rack.querySelectorAll<HTMLElement>(".project-target")];
    const ports = [...rack.querySelectorAll<HTMLElement>(".port")];
    const timers = new Set<number>();
    /** Runs `fn` after `ms`. `stop` cancels all the timers that are not complete. */
    const later = (ms: number, fn: () => void) => {
        const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms);
        timers.add(t);
    };
    /** Returns the projects in a random order. */
    const shuffled = () => all.map((el) => [Math.random(), el] as const).sort((a, b) => a[0] - b[0]).map(([, el]) => el);

    let at = 250;
    for (let round = 0; round < 2; round++) {
        for (const el of shuffled()) {
            later(at, () => { if (inView()) hop(el); });
            at += between(90, 380); // irregular on purpose
        }
        at += 350;
    }
    // The ports are also buttons, so their lights come on in sequence.
    ports.forEach((p, i) => later(500 + i * 90, () => p.classList.add("is-firing")));

    /** Makes one random project hop, then waits and does it again. */
    const now = () => later(between(3500, 7000), () => {
        if (inView()) hop(all[Math.floor(Math.random() * all.length)]);
        now();
    });
    later(at, now);

    /** Cancels all the hops. */
    const stop = () => {
        timers.forEach((t) => window.clearTimeout(t));
        timers.clear();
        rack.removeEventListener("pointerover", over);
        rack.removeEventListener("pointerdown", over);
    };
    /** Stops the hops when the visitor finds a project. */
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
