import { lights, setLight, useLight } from "../../../lib/lights";

// The mixer from decibulb. On my desk the faders run my room's lights. Here
// they run the page: push one up and that light comes on.
export default function MixerUnit() {
    const on = useLight();
    return (
        <div className="mixer" role="group" aria-label="Lights">
            <span className="mixer-screen" style={{ background: lights[on].field }} />
            <span className="faders">
                {lights.map((l, i) => (
                    <button
                        key={l.id}
                        className="fader"
                        aria-label={l.id === "off" ? "Lights off" : `${l.id} light`}
                        aria-pressed={i === on}
                        onClick={() => setLight(i)}
                    >
                        <i className="fader-cap" style={{ background: l.field }} />
                    </button>
                ))}
            </span>
        </div>
    );
}
