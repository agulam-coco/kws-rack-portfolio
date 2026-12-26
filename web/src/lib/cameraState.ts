import type Lenis from "lenis";
import { stages } from "../data/site";

// Shared, mutable state for the scene, written and read without re-renders.
export const cameraState: {
    progress: number;                                        // 0 at the name, 1 at the contact panel
    stage: number;                                           // index into stages of the shelf in view
    lenis: Lenis | null;                                     // smooth scroller (null on phones / reduced motion)
    goTo: (stageId: string, duration: number, project?: string) => void; // glide to a stage (phones: to the project)
    firePacket: (cableId: string, duration: number) => void; // send one big packet down a cable
    switchSpot: () => DOMRect | null;                        // where the rack's switch comes to rest (the boot screen lands on it)
} = {
    progress: 0,
    stage: 0,
    lenis: null,
    goTo: () => { },
    firePacket: () => { },
    switchSpot: () => null,
};

const listeners = new Set<(i: number) => void>();

export function setStage(i: number) {
    if (i === cameraState.stage) return;
    cameraState.stage = i;
    listeners.forEach((fn) => fn(i));
}

export function onStageChange(fn: (i: number) => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}

// jump to a stage, with a packet down the cable if there is one
export function jumpTo(stageId: string, cable?: string) {
    const from = Math.round(cameraState.progress * (stages.length - 1));
    const to = stages.findIndex((s) => s.id === stageId);
    const duration = Math.min(2.2, 0.9 + 0.25 * Math.abs(to - from));
    cameraState.goTo(stageId, duration, cable);
    if (cable) cameraState.firePacket(cable, duration);
}
