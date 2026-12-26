import { useSyncExternalStore } from "react";

// The page is lit the way my room is: pick a light and everything follows.
// The five faders on the rack's mixer are these five lights, left to right.
// Every visit starts on the first one. Your pick lasts until you leave.
// field: the page. ink: everything on it. led: the dot display on the rack. deep: ink for the white write-ups.
export const lights = [
    { id: "blue", field: "#9fc2ea", ink: "#10233f", led: "#9fc2ea", deep: "#10233f" },
    { id: "pink", field: "#f7a8c4", ink: "#5b0f1c", led: "#f7a8c4", deep: "#5b0f1c" },
    { id: "yellow", field: "#f6c21c", ink: "#17130a", led: "#f6c21c", deep: "#17130a" },
    { id: "green", field: "#1f6a3f", ink: "#f6d3e0", led: "#58d68a", deep: "#12402a" },
    { id: "off", field: "#26101f", ink: "#f2a9c6", led: "#f2a9c6", deep: "#26101f" },
] as const;

export const OFF = lights.length - 1;

const listeners = new Set<() => void>();
let current = 0;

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
    apply();
    listeners.forEach((fn) => fn());
}

// while a fader is moving: part way (0 to 1) from light `a` to light `b`
export function mixLights(a: number, b: number, amount: number) {
    const root = document.documentElement;
    root.classList.add("is-mixing");
    const mix = (k: "field" | "ink", t: number) =>
        root.style.setProperty(`--${k}`, `color-mix(in oklab, ${lights[b][k]} ${Math.round(t * 100)}%, ${lights[a][k]})`);
    mix("field", amount);
    // the letters flip faster than the page, so they stay readable
    mix("ink", Math.max(0, Math.min(1, (amount - 0.35) / 0.3)));
}

// runs once, before the first render
export const startLight = apply;

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const useLight = () => useSyncExternalStore(subscribe, () => current);
