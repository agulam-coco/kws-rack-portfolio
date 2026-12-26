import { useEffect, useRef, useState, type PointerEvent } from "react";
import { currentLight, lights, mixLights, OFF, setLight, useLight } from "../../../lib/lights";
import { reducedMotion } from "../../../lib/screen";

let hinted = false; // the faders only show off once per visit

// The mixer from decibulb. On my desk the faders run my room's lights. Here
// they run the page: slide one up and that light fades in, slide it down and
// the lights go out. A plain click works too.
export default function MixerUnit() {
    const on = useLight();
    const box = useRef<HTMLDivElement>(null);
    // the drag in progress, in a ref so a quick flick is read before React redraws
    const grab = useRef({ i: -1, id: -1, y: 0, from: 0, level: 0, moved: false });
    const [held, setHeld] = useState<{ i: number; level: number } | null>(null);

    // run the faders up and back when the mixer first comes into view
    useEffect(() => {
        const el = box.current;
        if (!el || hinted || reducedMotion()) return;
        let timer = 0;
        const io = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            timer = window.setTimeout(() => {
                hinted = true;
                el.classList.add("is-hinting");
                // take it off again, or a fader replays the run when it goes dark
                timer = window.setTimeout(() => el.classList.remove("is-hinting"), 1300);
            }, 900);
        }, { threshold: 1 });
        io.observe(el);
        return () => { io.disconnect(); window.clearTimeout(timer); };
    }, []);

    // Let go of the fader being dragged and settle the lights. The release can
    // go missing (a menu or another window takes the pointer), so several events
    // lead here; only the first one counts.
    const release = () => {
        const g = grab.current;
        if (g.i < 0) return;
        if (g.moved) {
            const lit = currentLight();
            setLight(g.level > 0.5 ? g.i : g.i === lit ? OFF : lit);
        }
        g.i = -1;
        setHeld(null);
    };

    const down = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
        release(); // one fader at a time
        e.currentTarget.setPointerCapture(e.pointerId);
        const from = i === currentLight() ? 1 : 0;
        grab.current = { i, id: e.pointerId, y: e.clientY, from, level: from, moved: false };
    };

    const move = (e: PointerEvent<HTMLButtonElement>) => {
        const g = grab.current;
        if (g.i < 0 || e.pointerId !== g.id) return;
        if (e.buttons === 0) return release(); // let go somewhere we didn't hear it
        const dy = g.y - e.clientY;
        if (!g.moved && Math.abs(dy) < 3) return;
        g.moved = true;
        g.level = Math.max(0, Math.min(1, g.from + dy / (e.currentTarget.getBoundingClientRect().height * 0.8)));
        setHeld({ i: g.i, level: g.level });
        if (g.i === on) mixLights(OFF, g.i, g.level); // pulling the lit one down dims it
        else mixLights(on, g.i, g.level);
    };

    const up = (e: PointerEvent<HTMLButtonElement>) => {
        if (e.pointerId === grab.current.id) release();
    };

    return (
        <div ref={box} className="mixer" role="group" aria-label="Lights">
            <span className="mixer-screen" style={{ background: "var(--field)" }} />
            <span className="faders">
                {lights.map((l, i) => (
                    <button
                        key={l.id}
                        className="fader"
                        aria-label={i === OFF ? "Lights off" : `${l.id} light`}
                        aria-pressed={i === on}
                        onPointerDown={down(i)}
                        onPointerMove={move}
                        onPointerUp={up}
                        onPointerCancel={up}
                        onLostPointerCapture={up}
                        onClick={() => { if (!grab.current.moved) setLight(i); grab.current.moved = false; }}
                    >
                        <i
                            className="fader-cap"
                            style={{
                                background: l.field,
                                ...(held?.i === i && { bottom: `calc((100% - 13px) * ${held.level})`, transition: "none" }),
                            }}
                        />
                    </button>
                ))}
            </span>
        </div>
    );
}
