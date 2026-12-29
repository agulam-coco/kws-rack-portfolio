import { getProject } from "../../data/projects";
import { ports, stages } from "../../data/site";
import { askFor, setActive } from "../../lib/active";
import { cameraState, jumpTo } from "../../lib/cameraState";
import { isNarrow } from "../../lib/screen";

/** One port of the switch. */
type Port = (typeof ports)[number];

/** The network switch, which is the menu of the site. Each port goes to one stop. */
export default function SwitchUnit() {
    /** Returns the click function for a port. */
    const go = (p: Port) => (e: React.MouseEvent<HTMLButtonElement>) => {
        // Start the blink of the port light again, also if it blinks now. The read of
        // `offsetWidth` makes the browser apply the removal first.
        const btn = e.currentTarget;
        btn.classList.remove("is-firing");
        void btn.offsetWidth;
        btn.classList.add("is-firing");

        // If the shelf is in view, make the project active now. If not, the shelf does it on
        // arrival.
        const there = stages[cameraState.stage].id === p.stage;
        if (there && getProject(p.cable)) setActive(p.cable);
        else if (getProject(p.cable)) askFor(p.cable);

        // A key press has no click count. Move the focus to the item that the visitor asked for,
        // so that the next Tab continues from there.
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
