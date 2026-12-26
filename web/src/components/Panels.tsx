import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { builds, nodes, type Project } from "../data/projects";
import { experience, person, school, stages, type StageId } from "../data/site";
import Token from "./Token";
import { pointAt, setActive, stopPointing, takeAsked, useActive } from "../lib/active";
import { cameraState, onStageChange } from "../lib/cameraState";
import { isNarrow } from "../lib/screen";

// The words beside the rack: big names, and one spinning token and one line for the
// one you're pointing at. On phones it all just sits under the rack.
export default function Panels() {
    const [stage, setStage] = useState(cameraState.stage);
    useEffect(() => onStageChange(setStage), []);
    const here = stages[stage].id;
    useEffect(() => { if (here === "home" || here === "contact") setActive(null); }, [here]);

    return (
        <div className="panels">
            <Shelf id="projects" list={nodes} open={here === "projects"} />
            <Shelf id="builds" list={builds} open={here === "builds"} />
            <Contact open={here === "contact"} />
        </div>
    );
}

// every panel can be tabbed into; focusing one scrolls to it (useScene)
const props = (id: StageId, open: boolean) => ({
    className: `panel${open ? " is-open" : ""}`,
    "data-panel": id,
});

function Shelf({ id, list, open }: { id: StageId; list: Project[]; open: boolean }) {
    const active = useActive();
    const first = list[0].id;
    const shown = list.some((p) => p.id === active) ? active : first;

    // arriving on a shelf picks the project you asked for, or its first
    useEffect(() => {
        if (!open || isNarrow()) return;
        // tabbed here: stay on the one that has focus, not the first
        const held = document.activeElement?.closest<HTMLElement>("[data-project], [data-name]")?.dataset;
        const focused = held?.project ?? held?.name;
        if (focused && list.some((p) => p.id === focused)) return setActive(focused);
        const asked = takeAsked(list.map((p) => p.id));
        if (asked !== "elsewhere") setActive(asked ?? first);
    }, [open, first, list]);

    return (
        <section {...props(id, open)} aria-label={id === "projects" ? "Projects" : "Builds"}>
            <ul className="names" style={{ "--n": list.length } as CSSProperties}>
                {list.map((p) => (
                    <li key={p.id} data-name={p.id} className={p.id === shown ? "is-shown" : undefined}>
                        <Link
                            to={`/projects/${p.id}`}
                            onPointerMove={(e) => {
                                if (e.pointerType !== "mouse") return;
                                const r = e.currentTarget.querySelector("b")!.getBoundingClientRect();
                                pointAt(p.id, (e.clientY - r.top) / r.height); // names are stacked
                            }}
                            onPointerLeave={stopPointing}
                            onFocus={() => setActive(p.id)}
                        >
                            <b>{p.name}</b>
                            <span className="peek">
                                <Token id={p.id} shown={open && p.id === shown} />
                                <span className="about">{p.line} <u>Read the write-up</u></span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Contact({ open }: { open: boolean }) {
    const links = [
        [person.email, `mailto:${person.email}`],
        ["LinkedIn", person.linkedin],
        ["GitHub", person.github],
        ["Resume", person.resume],
    ];
    return (
        <section {...props("contact", open)} aria-label="Contact">
            <ul className="jobs">
                {experience.map((e) => (
                    <li key={e.org}>
                        <b>{e.org}</b>
                        <span>{e.line}</span>
                    </li>
                ))}
                <li>
                    <b>{school.name}</b>
                    <span>{school.line}</span>
                </li>
            </ul>
            <a className="contact-token" href={`mailto:${person.email}`} aria-label={`Email ${person.email}`}>
                <Token id="contact" shown={open} />
            </a>
            <ul className="names">
                {links.map(([label, href]) => (
                    <li key={label} className="is-shown">
                        <a href={href} {...(label === person.email ? {} : { target: "_blank", rel: "noopener noreferrer" })}><b>{label}</b></a>
                    </li>
                ))}
            </ul>
        </section>
    );
}
