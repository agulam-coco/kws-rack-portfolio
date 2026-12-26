import { useSyncExternalStore } from "react";

// The page is lit the way my room is: pick a light and everything follows.
// The five faders on the rack's mixer are these five lights, left to right.
// Your pick is remembered in this browser; a first visit starts on the first one.
// field: the page. ink: everything on it. led: the dot display on the rack.
// paper and pop: the other two colors on the spinning tokens (lib/tokens). deep: ink for the white write-ups.
export const lights = [
    { id: "pink", field: "#f7a8c4", ink: "#5b0f1c", paper: "#fff0f5", pop: "#ef3f3a", led: "#f7a8c4", deep: "#5b0f1c" },
    { id: "blue", field: "#9fc2ea", ink: "#10233f", paper: "#eef5ff", pop: "#ff7a59", led: "#9fc2ea", deep: "#10233f" },
    { id: "yellow", field: "#f6c21c", ink: "#17130a", paper: "#fff6d6", pop: "#e8482c", led: "#f6c21c", deep: "#17130a" },
    { id: "green", field: "#1f6a3f", ink: "#f6d3e0", paper: "#0b3320", pop: "#f6c21c", led: "#58d68a", deep: "#12402a" },
    { id: "off", field: "#26101f", ink: "#f2a9c6", paper: "#12060e", pop: "#8d6bff", led: "#f2a9c6", deep: "#26101f" },
] as const;

export const OFF = lights.length - 1;

const listeners = new Set<() => void>();
const KEY = "light";

// storage can be blocked (private windows, strict settings): then it just isn't remembered
function saved() {
    try {
        const i = lights.findIndex((l) => l.id === localStorage.getItem(KEY));
        return Math.max(0, i);
    } catch { return 0; }
}

let current = saved();
let blend = { a: current, b: current, t: 1 }; // the mix on screen right now, for the tokens
export const getBlend = () => blend;

function apply() {
    const l = lights[current];
    const root = document.documentElement;
    root.classList.remove("is-mixing");
    root.style.setProperty("--field", l.field);
    root.style.setProperty("--ink", l.ink);
    root.style.setProperty("--deep", l.deep);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", l.field);
}

export function setLight(i: number) {
    current = i;
    blend = { a: i, b: i, t: 1 };
    apply();
    try { localStorage.setItem(KEY, lights[i].id); } catch { /* not remembered */ }
    listeners.forEach((fn) => fn());
}

// while a fader is moving: part way (0 to 1) from light `a` to light `b`
export function mixLights(a: number, b: number, amount: number) {
    const root = document.documentElement;
    root.classList.add("is-mixing");
    blend = { a, b, t: amount };
    const mix = (k: "field" | "ink", t: number) =>
        root.style.setProperty(`--${k}`, `color-mix(in oklab, ${lights[b][k]} ${Math.round(t * 100)}%, ${lights[a][k]})`);
    mix("field", amount);
    // the letters flip faster than the page, so they stay readable
    mix("ink", Math.max(0, Math.min(1, (amount - 0.35) / 0.3)));
}

// runs once, before the first render
export const startLight = apply;

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const currentLight = () => current;
export const useLight = () => useSyncExternalStore(subscribe, () => current);
