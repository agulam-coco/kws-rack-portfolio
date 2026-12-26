import { useEffect, useRef, useState } from "react";
import { finishBoot, isBooted, load } from "../lib/boot";
import { patchbay, PORTS } from "../lib/patchbay";
import { reducedMotion } from "../lib/screen";

// The boot screen: a switch seen head on, and patch cables coming up from
// below, one port at a time from left to right. Each one's lights come on once
// it has clicked in.
const STEP_MS = 300;  // between cables, so even a cached load shows each one
const HOLD_MS = 1800; // the last cable arrives, lights up and settles before the fade

export default function Loader() {
    const [skip] = useState(isBooted);
    const [still] = useState(reducedMotion);
    const [progress, setProgress] = useState(0);
    const [ready, setReady] = useState(false);
    const [plugged, setPlugged] = useState(0);
    const [gone, setGone] = useState(false);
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
        bay.current = patchbay(canvas.current!, still);
        return () => bay.current?.stop();
    }, [skip, still]);

    useEffect(() => { bay.current?.plug(plugged); }, [plugged]);

    // stop drawing once it has faded out
    useEffect(() => {
        if (!gone) return;
        const t = setTimeout(() => bay.current?.stop(), 500);
        return () => clearTimeout(t);
    }, [gone]);

    // one cable at a time until we catch up with the target
    useEffect(() => {
        if (skip || plugged >= target) return;
        const t = setTimeout(() => setPlugged((c) => c + 1), still ? 0 : STEP_MS);
        return () => clearTimeout(t);
    }, [skip, still, plugged, target]);

    useEffect(() => {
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
