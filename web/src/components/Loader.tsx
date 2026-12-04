import { useEffect, useState } from "react";
import { releaseIntro } from "../lib/intro";

const COUNT = 8;      // switches in the row
const STEP_MS = 140;  // min gap between flips, so even a cached load shows the sequence
const HOLD_MS = 250;  // let the last flip land before the fade

export default function Loader({ progress, done }: { progress: number; done: boolean }) {
    const target = done ? COUNT : Math.min(COUNT - 1, Math.floor(progress * COUNT));
    const [on, setOn] = useState(0);
    const [gone, setGone] = useState(false);

    // flip one switch at a time until we catch up with the target
    useEffect(() => {
        if (on >= target) return;
        const t = setTimeout(() => setOn((c) => c + 1), STEP_MS);
        return () => clearTimeout(t);
    }, [on, target]);

    useEffect(() => {
        if (!done || on < COUNT) return;
        const t = setTimeout(() => { setGone(true); releaseIntro(); }, HOLD_MS);
        return () => clearTimeout(t);
    }, [done, on]);

    return (
        <div className={`loader ${gone ? "is-done" : ""}`} role="status" aria-label="Loading">
            <div className="boot-row">
                {Array.from({ length: COUNT }, (_, i) => (
                    <span key={i} className={`boot-sw ${i < on ? "is-on" : ""}`}><b /></span>
                ))}
            </div>
        </div>
    );
}
