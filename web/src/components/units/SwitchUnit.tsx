import { ports } from "../../data/site";
import { jumpTo } from "../../lib/cameraState";

type Port = (typeof ports)[number];

export default function SwitchUnit() {
    const go = (p: Port) => (e: React.MouseEvent<HTMLButtonElement>) => {
        // flash this port's LED (restart the animation if it's already running)
        const btn = e.currentTarget;
        btn.classList.remove("is-firing");
        void btn.offsetWidth;
        btn.classList.add("is-firing");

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
