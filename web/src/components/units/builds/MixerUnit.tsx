import { useEffect, useRef, useState, type PointerEvent } from "react";
import { currentLight, lights, mixLights, OFF, setLight, useLight } from "../../../lib/lights";
import { reducedMotion } from "../../../lib/screen";

let hinted = false; // true after the faders show their movement; this occurs one time for each visit

/**
 * The mixer from the decibulb project. In my room, the faders control the lights. Here, they
 * control the colors of the page.
 *
 * Move a fader up to turn on its light. Move it down to turn the lights off. A click on a fader
 * also turns on its light.
 */
export default function MixerUnit() {
    const on = useLight();
    const box = useRef<HTMLDivElement>(null);
    // The fader that the visitor moves now. It is in a ref, so that the code can read a fast
    // movement before React renders. `i` is -1 when no fader moves.
    const grab = useRef({ i: -1, id: -1, y: 0, from: 0, level: 0, moved: false });
    const [held, setHeld] = useState<{ i: number; level: number } | null>(null);

    // When the mixer first comes into view, the faders move up and back one time.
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
                // Remove the class. If it stays, a fader does the movement again when its light
                // goes off.
                timer = window.setTimeout(() => el.classList.remove("is-hinting"), 1300);
            }, 900);
        }, { threshold: 1 });
        io.observe(el);
        return () => { io.disconnect(); window.clearTimeout(timer); };
    }, []);

    /**
     * Releases the fader and selects the light.
     *
     * The browser can lose the release event, for example when a menu opens. Thus more than one
     * event calls this function, and only the first call has an effect.
     */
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

    /** Holds a fader. */
    const down = (i: number) => (e: PointerEvent<HTMLButtonElement>) => {
        release(); // only one fader moves at a time
        e.currentTarget.setPointerCapture(e.pointerId);
        const from = i === currentLight() ? 1 : 0;
        grab.current = { i, id: e.pointerId, y: e.clientY, from, level: from, moved: false };
    };

    /** Moves the fader with the pointer and mixes the lights. */
    const move = (e: PointerEvent<HTMLButtonElement>) => {
        const g = grab.current;
        if (g.i < 0 || e.pointerId !== g.id) return;
        if (e.buttons === 0) return release(); // the release occurred, but no event came
        const dy = g.y - e.clientY;
        if (!g.moved && Math.abs(dy) < 3) return;
        g.moved = true;
        g.level = Math.max(0, Math.min(1, g.from + dy / (e.currentTarget.getBoundingClientRect().height * 0.8)));
        setHeld({ i: g.i, level: g.level });
        if (g.i === on) mixLights(OFF, g.i, g.level); // the fader of the light that is on makes the page darker
        else mixLights(on, g.i, g.level);
    };

    /** Releases the fader if the event comes from the same pointer. */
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
