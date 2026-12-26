import { useEffect, useRef, useState } from "react";
import { finishBoot, isBooted, load } from "../lib/boot";
import { cameraState } from "../lib/cameraState";
import type { patchbay } from "../lib/patchbay";
import { reducedMotion } from "../lib/screen";

// The boot screen: a switch seen head on, and patch cables coming up from
// below, one port at a time from left to right. Each one's lights come on once
// it has clicked in. Then the page shows through and the switch flies into the
// rack's own switch.
const PORTS = 8;
const STEP_MS = 320;  // between cables, so even a cached load shows each one
const HOLD_MS = 1800; // the last cable arrives, lights up and settles before the fade

// Shrinks and carries the drawn switch from where it is (`from`) onto the
// rack's (`to`), wiping away the cables and brush below it. Says how long it takes.
function handOver(canvas: HTMLCanvasElement, from?: DOMRect, to?: DOMRect | null) {
    if (!from || !to || !to.width) {
        canvas.animate({ opacity: 0 }, { duration: 350, fill: "forwards" });
        return 350;
    }
    // on wide screens the rack is still pushing in: arrive when it does
    const time = window.innerWidth > 900 ? 1900 : 1100;
    const x = from.x + from.width / 2, y = from.y + from.height / 2;
    const dx = to.x + to.width / 2 - x, dy = to.y + to.height / 2 - y;
    const cut = `inset(0 0 ${Math.max(0, canvas.clientHeight - from.bottom - 8)}px 0)`;
    canvas.style.transformOrigin = `${x}px ${y}px`;
    canvas.animate(
        [{ clipPath: "inset(0 0 0 0)" }, { clipPath: cut }],
        { duration: time * 0.35, easing: "ease-in", fill: "forwards" },
    );
    canvas.animate(
        [{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${to.width / from.width})` }],
        { duration: time, easing: "cubic-bezier(.65, 0, .25, 1)", fill: "forwards" },
    );
    canvas.animate(
        [{ opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }],
        { duration: time + 150, fill: "forwards" },
    );
    return time + 150;
}

export default function Loader() {
    const [skip] = useState(isBooted);
    const [still] = useState(reducedMotion);
    const [progress, setProgress] = useState(0);
    const [ready, setReady] = useState(false);
    const [plugged, setPlugged] = useState(0);
    const [gone, setGone] = useState(false);
    const [away, setAway] = useState(false);   // it has landed; nothing left to show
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

    // hand over to the page, then stop drawing
    useEffect(() => {
        if (!gone) return;
        const time = still ? 350 : handOver(canvas.current!, bay.current?.face(), cameraState.switchSpot());
        const t = setTimeout(() => { bay.current?.stop(); bay.current = null; setAway(true); }, time);
        return () => clearTimeout(t);
    }, [gone, still]);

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
        <div className={`loader${gone ? " is-done" : ""}${away ? " is-away" : ""}`} role="status" aria-label="Loading" data-plugged={plugged}>
            <canvas ref={canvas} className="bl" aria-hidden />
            {/* the same picture and styles as index.html shows before any code has arrived */}
            {!live && (
                <div className="boot-wait" aria-hidden>
                    <img src="/boot-bay.webp" alt="" />
                    <p>patching in</p>
                </div>
            )}
        </div>
    );
}
