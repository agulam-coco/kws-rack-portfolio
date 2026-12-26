import { getProject } from "../../data/projects";
import { ports, stages } from "../../data/site";
import { askFor, setActive } from "../../lib/active";
import { cameraState, jumpTo } from "../../lib/cameraState";
import { isNarrow } from "../../lib/screen";

type Port = (typeof ports)[number];

export default function SwitchUnit() {
    const go = (p: Port) => (e: React.MouseEvent<HTMLButtonElement>) => {
        // flash this port's LED (restart the animation if it's already running)
        const btn = e.currentTarget;
        btn.classList.remove("is-firing");
        void btn.offsetWidth;
        btn.classList.add("is-firing");

        const there = stages[cameraState.stage].id === p.stage;
        if (there && getProject(p.cable)) setActive(p.cable);
        else if (getProject(p.cable)) askFor(p.cable);

        // Pressed with a key (no click count): move focus to what you asked
        // for, so the next Tab carries on from there instead of jumping back.
        if (e.detail === 0 && p.stage !== "home") {
            const target = p.cable === "contact" ? '[data-panel="contact"] a'
                : isNarrow() ? `[data-name="${p.cable}"] a` : `[data-project="${p.cable}"]`;
            document.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
        }
        jumpTo(p.stage, p.cable);
    };

    return (
        <section className="unit plate switch-plate">
            <nav className="switch" aria-label="Site navigation">
                <div className="ports">
                    {ports.map((p) => (
                        <button
                            key={p.label}
                            className="port"
                            data-port={p.cable}
                            onClick={go(p)}
                            onAnimationEnd={(e) => e.currentTarget.classList.remove("is-firing")}
                            aria-label={`Go to ${p.label}`}
                        >
                            <span className="port-label">{p.label}</span>
                            <span className="jack"><i className="led" /></span>
                        </button>
                    ))}
                </div>
            </nav>
        </section>
    );
}
