import { useEffect, useState, type CSSProperties } from "react";
import { finishBoot, isBooted, load } from "../lib/boot";
import { reducedMotion } from "../lib/screen";

// The boot screen: a switch seen head on, and patch cables coming up from
// below, one port at a time from left to right. Each one's lights come on once
// it has clicked in.
const PORTS = 8;
const STEP_MS = 260;  // between cables, so even a cached load shows each one
const HOLD_MS = 800;  // let the last cable's lights flicker before the fade

const X = (i: number) => 46 + i * 44; // middle of port i, in the drawing's units

// Straight down out of the plug, then a bend toward the middle and off the screen
function cable(i: number) {
    const x = X(i), end = 200 + (x - 200) * 0.45;
    return `M ${x} 112 V 150 C ${x} 230, ${end} 240, ${end} 340 V 1600`;
}

export default function Loader() {
    const [skip] = useState(isBooted);
    const [still] = useState(reducedMotion);
    const [progress, setProgress] = useState(0);
    const [ready, setReady] = useState(false);
    const [plugged, setPlugged] = useState(0);
    const [gone, setGone] = useState(false);
    // the last port waits until everything has loaded
    const target = ready ? PORTS : Math.min(PORTS - 1, Math.floor(progress * PORTS));

    useEffect(() => {
        if (skip) return;
        let alive = true;
        load((p) => { if (alive) setProgress(p); }).then(() => { if (alive) setReady(true); });
        return () => { alive = false; };
    }, [skip]);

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
    const ports = Array.from({ length: PORTS }, (_, i) => i);
    return (
        <div className={`loader${gone ? " is-done" : ""}`} role="status" aria-label="Loading">
            <svg className="bl" viewBox="0 0 400 200" aria-hidden>
                <rect className="bl-case" x="6" y="30" width="388" height="112" rx="8" />
                <rect className="bl-face" x="16" y="44" width="368" height="86" rx="3" />
                {ports.map((i) => (
                    <g key={i}>
                        <text className="bl-num" x={X(i)} y="55">{i + 1}</text>
                        <rect className="bl-port" x={X(i) - 17} y="76" width="34" height="34" rx="2" />
                    </g>
                ))}
                {ports.map((i) => (
                    <g key={i} className={`bl-cable${i < plugged ? " is-in" : ""}`}>
                        <path className="bl-edge" d={cable(i)} />
                        <path className="bl-cord" d={cable(i)} />
                        <rect className="bl-plug" x={X(i) - 11} y="82" width="22" height="26" rx="2" />
                        <path className="bl-boot" d={`M ${X(i) - 14} 100 h 28 v 20 l -7 22 h -14 l -7 -22 z`} />
                        <path className="bl-ribs" d={`M ${X(i) - 10} 109 h 20 M ${X(i) - 9} 116 h 18 M ${X(i) - 8} 123 h 16`} />
                    </g>
                ))}
                {ports.map((i) => (
                    <g key={i} className={`bl-leds${i < plugged ? " is-on" : ""}`} style={{ "--i": i } as CSSProperties}>
                        <rect className="bl-led link" x={X(i) - 14} y="61" width="10" height="7" rx="1.5" />
                        <rect className="bl-led act" x={X(i) + 4} y="61" width="10" height="7" rx="1.5" />
                    </g>
                ))}
            </svg>
        </div>
    );
}
