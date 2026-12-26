import { useSyncExternalStore } from "react";

// The page is lit the way my room is: pick a light and everything follows.
// The five faders on the rack's mixer are these five lights, left to right.
// field: the page. ink: everything on it. deep: ink for the white write-ups.
export const lights = [
    { id: "pink", field: "#f7a8c4", ink: "#5b0f1c", deep: "#5b0f1c" },
    { id: "yellow", field: "#f6c21c", ink: "#17130a", deep: "#17130a" },
    { id: "blue", field: "#9fc2ea", ink: "#10233f", deep: "#10233f" },
    { id: "green", field: "#1f6a3f", ink: "#f6d3e0", deep: "#12402a" },
    { id: "off", field: "#26101f", ink: "#f2a9c6", deep: "#26101f" },
] as const;

const KEY = "light";
const listeners = new Set<() => void>();
let current = 0;

function apply() {
    const l = lights[current];
    const s = document.documentElement.style;
    s.setProperty("--field", l.field);
    s.setProperty("--ink", l.ink);
    s.setProperty("--deep", l.deep);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", l.field);
}

export function setLight(i: number) {
    current = (i + lights.length) % lights.length;
    apply();
    try { localStorage.setItem(KEY, lights[current].id); } catch { /* private mode */ }
    listeners.forEach((fn) => fn());
}

export const nextLight = () => setLight(current + 1);

// runs once, before the first render
export function restoreLight() {
    try {
        const i = lights.findIndex((l) => l.id === localStorage.getItem(KEY));
        if (i > 0) current = i;
    } catch { /* private mode */ }
    apply();
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const useLight = () => useSyncExternalStore(subscribe, () => current);
