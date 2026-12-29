import { useSyncExternalStore } from "react";

/**
 * The five lights. The selected light sets the colors of the full site.
 *
 * The five faders on the mixer of the rack are these five lights, from left to right. The browser
 * remembers the selected light. A first visit starts with the first light.
 *
 * - `field`: the page.
 * - `ink`: the letters and the text on the page.
 * - `paper`, `pop`: the other two colors of the tokens (`lib/tokens`).
 * - `led`: the dot display on the rack.
 * - `deep`: the text on the white write-ups.
 *
 * If you change an id, a `field` or an `ink`, also change the script in `index.html`.
 */
export const lights = [
    { id: "pink", field: "#f7a8c4", ink: "#5b0f1c", paper: "#fff0f5", pop: "#ef3f3a", led: "#f7a8c4", deep: "#5b0f1c" },
    { id: "blue", field: "#9fc2ea", ink: "#10233f", paper: "#eef5ff", pop: "#ff7a59", led: "#9fc2ea", deep: "#10233f" },
    { id: "yellow", field: "#f6c21c", ink: "#17130a", paper: "#fff6d6", pop: "#e8482c", led: "#f6c21c", deep: "#17130a" },
    { id: "green", field: "#1f6a3f", ink: "#f6d3e0", paper: "#0b3320", pop: "#f6c21c", led: "#58d68a", deep: "#12402a" },
    { id: "off", field: "#26101f", ink: "#f2a9c6", paper: "#12060e", pop: "#8d6bff", led: "#f2a9c6", deep: "#26101f" },
] as const;

/** The index of the light "off". */
export const OFF = lights.length - 1;

const listeners = new Set<() => void>();
const KEY = "light"; // the name in the browser storage

/**
 * Reads the saved light. If the browser blocks the storage, or if the value is unknown, it
 * returns the first light.
 */
function saved() {
    try {
        const i = lights.findIndex((l) => l.id === localStorage.getItem(KEY));
        return Math.max(0, i);
    } catch { return 0; }
}

let current = saved();
let blend = { a: current, b: current, t: 1 }; // the mix that the page shows now
/** Returns the mix that the page shows now: from light `a` to light `b`, with `t` from 0 to 1. */
export const getBlend = () => blend;

/** Writes the colors of the current light to the page. */
function apply() {
    const l = lights[current];
    const root = document.documentElement;
    root.classList.remove("is-mixing");
    root.style.setProperty("--field", l.field);
    root.style.setProperty("--ink", l.ink);
    root.style.setProperty("--deep", l.deep);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", l.field);
}

/** Selects a light, saves it and tells all listeners. */
export function setLight(i: number) {
    current = i;
    blend = { a: i, b: i, t: 1 };
    apply();
    try { localStorage.setItem(KEY, lights[i].id); } catch { /* the browser does not save it */ }
    listeners.forEach((fn) => fn());
}

/**
 * Shows a mix of two lights while a fader moves. It does not select a light.
 *
 * @param a - The light at 0.
 * @param b - The light at 1.
 * @param amount - The position between the two lights, 0 to 1.
 */
export function mixLights(a: number, b: number, amount: number) {
    const root = document.documentElement;
    root.classList.add("is-mixing");
    blend = { a, b, t: amount };
    /** Writes a mix of one color to the page. */
    const mix = (k: "field" | "ink", t: number) =>
        root.style.setProperty(`--${k}`, `color-mix(in oklab, ${lights[b][k]} ${Math.round(t * 100)}%, ${lights[a][k]})`);
    mix("field", amount);
    // The letters change faster than the page, so that the text stays easy to read.
    mix("ink", Math.max(0, Math.min(1, (amount - 0.35) / 0.3)));
}

/** Sets the saved light. `main.tsx` calls it one time, before the first render. */
export const startLight = apply;

/** Calls `fn` after each change. Returns a function that removes the listener. */
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
/** Returns the index of the selected light. */
export const currentLight = () => current;
/** React hook that returns the index of the selected light. */
export const useLight = () => useSyncExternalStore(subscribe, () => current);
