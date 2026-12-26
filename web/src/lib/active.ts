import { useSyncExternalStore } from "react";

// The project you're pointing at, by its drive on the rack or by its name in
// the list. Both light up together, and the cable follows (Cables.tsx).
let current: string | null = null;
const listeners = new Set<() => void>();

export function setActive(id: string | null) {
    if (id === current) return;
    current = id;
    listeners.forEach((fn) => fn());
}
export const getActive = () => current;
export const onActive = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const useActive = () => useSyncExternalStore(onActive, getActive);

// ---------- pointing with a mouse ----------
// The one you're on stays locked until you clearly move to another: the mouse
// has to be in the middle 60% of it and rest there for a moment. The edges
// never switch, so two neighbors can't fight, and you can cross a name on the
// way up to a token without losing it.
const EDGE = 0.2;   // how much of each side doesn't count
const REST = 90;    // ms

let waiting: string | null = null;
let timer = 0;

export function stopPointing() {
    window.clearTimeout(timer);
    waiting = null;
}

// along: 0 at one edge of the target, 1 at the other
export function pointAt(id: string, along: number) {
    if (id === current || along < EDGE || along > 1 - EDGE) return stopPointing();
    if (waiting === id) return;
    stopPointing();
    waiting = id;
    timer = window.setTimeout(() => { waiting = null; setActive(id); }, REST);
}

// ---------- asked for by name ----------
// A switch port leads to one project. The shelf you land on picks that one
// instead of its first.
let asked: { id: string; until: number } | null = null;
export const askFor = (id: string) => { asked = { id, until: performance.now() + 3000 }; };
export function takeAsked(ids: string[]): string | "elsewhere" | null {
    if (!asked || performance.now() > asked.until) return asked = null;
    if (!ids.includes(asked.id)) return "elsewhere"; // only passing by this shelf
    const { id } = asked;
    asked = null;
    return id;
}
