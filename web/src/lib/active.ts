import { useSyncExternalStore } from "react";

/**
 * The active project: the one that the visitor points at.
 *
 * The visitor can point at its drive on the rack or at its name in the list. The two become
 * bright together, and the cable moves with the drive (`Cables.tsx`).
 */
let current: string | null = null;
const listeners = new Set<() => void>();

/** Sets the active project and tells all listeners. `null` means no project. */
export function setActive(id: string | null) {
    if (id === current) return;
    current = id;
    listeners.forEach((fn) => fn());
}

/** Returns the id of the active project, or `null`. */
export const getActive = () => current;
/** Calls `fn` after each change. Returns a function that removes the listener. */
export const onActive = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
/** React hook that returns the id of the active project. */
export const useActive = () => useSyncExternalStore(onActive, getActive);

// ---------- how to point with a mouse ----------
// The active project changes only when the visitor clearly moves to a different one. The mouse
// must stay in the middle 60% of that project for a short time. Thus two adjacent projects do not
// compete, and the mouse can cross a name on its way to a token.
const EDGE = 0.2; // the part at each side that does not count
const REST = 90; // ms that the mouse must stay

let waiting: string | null = null;
let timer = 0;

/** Cancels a change that waits for the mouse to stay. */
export function stopPointing() {
    window.clearTimeout(timer);
    waiting = null;
}

/**
 * Reports that the mouse is on a project.
 *
 * @param id - The project below the mouse.
 * @param along - The position on the project: 0 at one edge, 1 at the opposite edge.
 */
export function pointAt(id: string, along: number) {
    if (id === current || along < EDGE || along > 1 - EDGE) return stopPointing();
    if (waiting === id) return;
    stopPointing();
    waiting = id;
    timer = window.setTimeout(() => { waiting = null; setActive(id); }, REST);
}

// ---------- a project that a switch port asks for ----------
// A switch port goes to one project. The shelf then selects that project, not its first one.
let asked: { id: string; until: number } | null = null;
/** Asks for a project. The request is valid for 3 seconds. */
export const askFor = (id: string) => { asked = { id, until: performance.now() + 3000 }; };

/**
 * Gets the request, if it is for this shelf.
 *
 * @param ids - The projects on the shelf.
 * @returns The project id, `null` if there is no request, or `"elsewhere"` if the request is for
 *   a different shelf.
 */
export function takeAsked(ids: string[]): string | "elsewhere" | null {
    if (!asked || performance.now() > asked.until) return asked = null;
    if (!ids.includes(asked.id)) return "elsewhere"; // the page only goes past this shelf
    const { id } = asked;
    asked = null;
    return id;
}
