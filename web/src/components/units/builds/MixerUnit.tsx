import { useEffect, useRef, useState, type PointerEvent } from "react";
import { lights, mixLights, OFF, setLight, useLight } from "../../../lib/lights";
import { reducedMotion } from "../../../lib/screen";

let hinted = false; // the faders only show off once per visit

// The mixer from decibulb. On my desk the faders run my room's lights. Here
// they run the page: slide one up and that light fades in, slide it down and
// the lights go out. A plain click works too.
export default function MixerUnit() {
    const on = useLight();
    const box = useRef<HTMLDivElement>(null);
    const grab = useRef({ y: 0, from: 0, moved: false });
    const [held, setHeld] = useState<{ i: number; level: number } | null>(null);

    // run the faders up and back when the mixer first comes into view
    useEffect(() => {
        const el = box.current;
        if (!el || hinted || reducedMotion()) return;
        let timer = 0;
        const io = new IntersectionObserver(([e]) => {
            if (!e.isIntersecting) return;
            io.disconnect();
            timer = window.setTimeout(() => { hinted = true; el.classList.add("is-hinting"); }, 900);
        }, { threshold: 1 });
        io.observe(el);
        return () => { io.disconnect(); window.clearTimeout(timer); };
    }, []);

    const down = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        grab.current = { y: e.clientY, from: i === on ? 1 : 0, moved: false };
    };

    const move = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const g = grab.current;
        const dy = g.y - e.clientY;
        if (!g.moved && Math.abs(dy) < 3) return;
        g.moved = true;
        const level = Math.max(0, Math.min(1, g.from + dy / (e.currentTarget.getBoundingClientRect().height * 0.8)));
        setHeld({ i, level });
        if (i === on) mixLights(OFF, i, level); // pulling the lit one down dims it
        else mixLights(on, i, level);
    };

    const up = (i: number) => () => {
        if (grab.current.moved && held) setLight(held.level > 0.5 ? i : i === on ? OFF : on);
        setHeld(null);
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
                        onPointerMove={move(i)}
                        onPointerUp={up(i)}
                        onPointerCancel={up(i)}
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
