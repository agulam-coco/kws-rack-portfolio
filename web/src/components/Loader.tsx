import { useEffect, useRef, useState } from "react";
import { finishBoot, isBooted, load } from "../lib/boot";
import type { patchbay } from "../lib/patchbay";
import { reducedMotion } from "../lib/screen";

// The boot screen: a switch seen head on, and patch cables coming up from
// below, one port at a time from left to right. Each one's lights come on once
// it has clicked in. Then the whole screen slides up off the page.
const PORTS = 8;
const STEP_MS = 320;  // between cables, so even a cached load shows each one
const HOLD_MS = 1800; // the last cable arrives, lights up and settles before it leaves
const LONGEST_MS = 12_000; // never hold the page longer than this

export default function Loader() {
    const [skip] = useState(isBooted);
    const [still] = useState(reducedMotion);
    const [progress, setProgress] = useState(0);
    const [ready, setReady] = useState(false);
    const [plugged, setPlugged] = useState(0);
    const [gone, setGone] = useState(false);
    const [drawn, setDrawn] = useState(false); // the 3D scene is up (or can't be)
    const [live, setLive] = useState(false);   // it is, so the still picture can go
    const canvas = useRef<HTMLCanvasElement>(null);
    const bay = useRef<ReturnType<typeof patchbay> | null>(null);
    // the last port waits until everything has loaded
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
        // the 3D code is its own download, like the tokens'
        import("../lib/patchbay")
            .then((m) => { if (alive) { bay.current = m.patchbay(canvas.current!, still); setLive(true); } })
            .catch(() => { /* no WebGL, or offline: the site still opens */ })
            .finally(() => { if (alive) setDrawn(true); });
        return () => { alive = false; bay.current?.stop(); bay.current = null; };
    }, [skip, still]);

    useEffect(() => { bay.current?.plug(plugged); }, [plugged, drawn]);

    // stop drawing once it's off the page
    useEffect(() => {
        if (!gone) return;
        const t = setTimeout(() => { bay.current?.stop(); bay.current = null; }, 800);
        return () => clearTimeout(t);
    }, [gone]);

    // a machine that can't keep up still gets in
    useEffect(() => {
        if (skip || !drawn || !ready) return;
        const t = setTimeout(() => { setGone(true); finishBoot(); }, LONGEST_MS);
        return () => clearTimeout(t);
    }, [skip, drawn, ready]);

    // one cable at a time until we catch up with the target
    useEffect(() => {
        if (skip || !drawn || plugged >= target) return;
        const t = setTimeout(() => setPlugged((c) => c + 1), still ? 0 : STEP_MS);
        return () => clearTimeout(t);
    }, [skip, still, drawn, plugged, target]);

    useEffect(() => {
        if (skip || !ready || plugged < PORTS) return;
        const t = setTimeout(() => { setGone(true); finishBoot(); }, HOLD_MS);
        return () => clearTimeout(t);
    }, [skip, ready, plugged]);

    if (skip) return null;
    return (
        <div className={`loader${gone ? " is-done" : ""}`} role="status" aria-label="Loading" data-plugged={plugged}>
            <canvas ref={canvas} className="bl" aria-hidden />
            {/* the same picture and styles as index.html shows before any code has arrived */}
            {!live && (
                <div className="boot-wait" aria-hidden>
                    <img src="/boot-bay.webp" alt="" />
                </div>
            )}
        </div>
    );
}
