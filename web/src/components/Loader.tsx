import { useEffect, useState } from "react";
import { finishBoot, isBooted, load } from "../lib/boot";

const COUNT = 8;      // switches in the row, one per port
const STEP_MS = 120;  // min gap between flips, so even a cached load shows the sequence
const HOLD_MS = 260;  // let the last flip land before the fade

export default function Loader() {
    const [skip] = useState(isBooted);
    const [progress, setProgress] = useState(0);
    const [ready, setReady] = useState(false);
    const [on, setOn] = useState(0);
    const [gone, setGone] = useState(false);
    const target = ready ? COUNT : Math.min(COUNT - 1, Math.floor(progress * COUNT));

    useEffect(() => {
        if (skip) return;
        let alive = true;
        load((p) => { if (alive) setProgress(p); }).then(() => { if (alive) setReady(true); });
        return () => { alive = false; };
    }, [skip]);

    // flip one switch at a time until we catch up with the target
    useEffect(() => {
        if (skip || on >= target) return;
        const t = setTimeout(() => setOn((c) => c + 1), STEP_MS);
        return () => clearTimeout(t);
    }, [skip, on, target]);

    useEffect(() => {
        if (skip || !ready || on < COUNT) return;
        const t = setTimeout(() => { setGone(true); finishBoot(); }, HOLD_MS);
        return () => clearTimeout(t);
    }, [skip, ready, on]);

    if (skip) return null;
    return (
        <div className={`loader${gone ? " is-done" : ""}`} role="status" aria-label="Loading">
            <div className="boot-row">
                {Array.from({ length: COUNT }, (_, i) => (
                    <span key={i} className={`boot-sw${i < on ? " is-on" : ""}`}><b /></span>
                ))}
            </div>
        </div>
    );
}
