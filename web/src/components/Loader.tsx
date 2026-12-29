import { useEffect, useRef, useState } from "react";
import { finishBoot, isBooted, load } from "../lib/boot";
import type { patchbay } from "../lib/patchbay";
import { reducedMotion } from "../lib/screen";

const PORTS = 8; // must be the same as PORTS in lib/patchbay-parts.ts
const STEP_MS = 320; // time between cables; must be the same as in scripts/boot-picture.mjs
const HOLD_MS = 1800; // time for the last cable to arrive, turn on its lights and stop
const LONGEST_MS = 12_000; // the maximum time that the boot screen holds the page

/** Finds the still picture of the switch that `index.html` shows first. */
const picture = () => document.querySelector(".boot-wait");

/**
 * The boot screen: a switch, seen from the front, and patch cables that come up from below.
 *
 * The cables go into the ports one at a time, from left to right. The lights of a port come on
 * after its cable is in. The last cable waits until all the files are loaded. Then the screen
 * moves up and off the page. The component draws nothing if the site already started.
 */
export default function Loader() {
    const [skip] = useState(isBooted);
    const [still] = useState(reducedMotion);
    const [progress, setProgress] = useState(0);
    const [ready, setReady] = useState(false);
    const [plugged, setPlugged] = useState(0);
    const [gone, setGone] = useState(false);
    const [drawn, setDrawn] = useState(false); // true when the 3D scene is ready or cannot load
    const canvas = useRef<HTMLCanvasElement>(null);
    const bay = useRef<ReturnType<typeof patchbay> | null>(null);
    // The number of cables that must be in now. The last port waits until all the files are
    // loaded.
    const target = ready ? PORTS : Math.min(PORTS - 1, Math.floor(progress * PORTS));

    useEffect(() => {
        if (skip) return;
        let alive = true;
        load((p) => { if (alive) setProgress(p); }).then(() => { if (alive) setReady(true); });
        return () => { alive = false; };
    }, [skip]);

    useEffect(() => {
        if (skip) return;
        let alive = true;
        // The 3D code is a separate download. The scene paints the port numbers one time only, so
        // the font must load first.
        Promise.all([import("../lib/patchbay"), document.fonts.load('600 40px "Archivo Variable"').catch(() => { })])
            .then(([m]) => { if (alive) bay.current = m.patchbay(canvas.current!, still, () => picture()?.remove()); })
            .catch(() => { /* no WebGL or no connection: the site opens without the 3D scene */ })
            .finally(() => { if (alive) setDrawn(true); });
        return () => { alive = false; bay.current?.stop(); bay.current = null; };
    }, [skip, still]);

    useEffect(() => { bay.current?.plug(plugged); }, [plugged, drawn]);

    // If the visitor leaves the page during the boot, also remove the still picture.
    useEffect(() => () => { if (location.pathname !== "/") picture()?.remove(); }, []);
    // Without the 3D scene, the still picture stays. It goes away with the boot screen.
    useEffect(() => { if (gone) picture()?.classList.add("is-done"); }, [gone]);

    // After the screen is off the page, stop the drawing.
    useEffect(() => {
        if (!gone) return;
        const t = setTimeout(() => { bay.current?.stop(); bay.current = null; }, 800);
        return () => clearTimeout(t);
    }, [gone]);

    // Open the site after LONGEST_MS, also if a slow computer did not draw all the cables.
    useEffect(() => {
        if (skip || !drawn || !ready) return;
        const t = setTimeout(() => { setGone(true); finishBoot(); }, LONGEST_MS);
        return () => clearTimeout(t);
    }, [skip, drawn, ready]);

    // Send one cable at a time until the count is correct.
    useEffect(() => {
        if (skip || !drawn || plugged >= target) return;
        const t = setTimeout(() => setPlugged((c) => c + 1), still ? 0 : STEP_MS);
        return () => clearTimeout(t);
    }, [skip, still, drawn, plugged, target]);

    useEffect(() => {
        // All the cables are in. Wait for a short time, then open the site.
        if (skip || !ready || plugged < PORTS) return;
        const t = setTimeout(() => { setGone(true); finishBoot(); }, HOLD_MS);
        return () => clearTimeout(t);
    }, [skip, ready, plugged]);

    if (skip) return null;
    return (
        <div className={`loader${gone ? " is-done" : ""}`} role="status" aria-label="Loading" data-plugged={plugged}>
            <canvas ref={canvas} className="bl" aria-hidden />
        </div>
    );
}
