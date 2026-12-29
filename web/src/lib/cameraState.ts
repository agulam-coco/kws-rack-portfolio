import { stages } from "../data/site";

/** Shared state of the scene. Code reads and writes it directly, so React does not render again. */
export const cameraState: {
    progress: number; // 0 at the name, 1 at the contact panel (always 0 on phones)
    stage: number; // index in `stages` of the shelf in view
    goTo: (stageId: string, duration: number, project?: string) => void; // scroll to a stop (on phones, to the project)
    firePacket: (cableId: string, duration: number) => void; // send one large packet down a cable
} = {
    progress: 0,
    stage: 0,
    goTo: () => { },
    firePacket: () => { },
};

const listeners = new Set<(i: number) => void>();

/** Sets the stop in view and tells all listeners. */
export function setStage(i: number) {
    if (i === cameraState.stage) return;
    cameraState.stage = i;
    listeners.forEach((fn) => fn(i));
}

/** Calls `fn` after each change of the stop. Returns a function that removes the listener. */
export function onStageChange(fn: (i: number) => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}

/**
 * Goes to a stop. If there is a cable, a packet goes down it at the same time.
 *
 * @param stageId - The stop to go to.
 * @param cable - The id of the cable. For a project, this is also the project id.
 */
export function jumpTo(stageId: string, cable?: string) {
    const from = Math.round(cameraState.progress * (stages.length - 1));
    const to = stages.findIndex((s) => s.id === stageId);
    const duration = Math.min(2.2, 0.9 + 0.25 * Math.abs(to - from));
    cameraState.goTo(stageId, duration, cable);
    if (cable) cameraState.firePacket(cable, duration);
}
