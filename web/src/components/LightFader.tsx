import { lights, setLight, useLight } from "../lib/lights";

// The same five lights as the mixer on the rack, laid along one fader, for
// people who haven't found the mixer yet.
const last = lights.length - 1;

export default function LightFader() {
    const on = useLight();
    return (
        <label className="lights">
            Lights
            <span className="lights-slot">
                {lights.map((l, i) => (
                    <i key={l.id} style={{ background: l.field, left: `calc(var(--cap) / 2 + (100% - var(--cap)) * ${i / last})` }} />
                ))}
                <input
                    type="range"
                    min={0}
                    max={last}
                    step={1}
                    value={on}
                    aria-valuetext={lights[on].id}
                    onChange={(e) => setLight(Number(e.target.value))}
                />
            </span>
        </label>
    );
}
