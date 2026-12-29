import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { builds, nodes, type Project } from "../data/projects";
import { experience, person, school, stages, type StageId } from "../data/site";
import Token from "./Token";
import { pointAt, setActive, stopPointing, takeAsked, useActive } from "../lib/active";
import { cameraState, onStageChange } from "../lib/cameraState";
import { isNarrow } from "../lib/screen";

/**
 * The text beside the rack: the names of the projects, with one token and one line for the active
 * project. On phones, all the projects are below the rack.
 */
export default function Panels() {
    const [stage, setStage] = useState(cameraState.stage);
    useEffect(() => onStageChange(setStage), []);
    const here = stages[stage].id;
    // The first screen and the contact panel have no active project.
    useEffect(() => { if (here === "home" || here === "contact") setActive(null); }, [here]);

    return (
        <div className="panels">
            <Shelf id="projects" list={nodes} open={here === "projects"} />
            <Shelf id="builds" list={builds} open={here === "builds"} />
            <Contact open={here === "contact"} />
        </div>
    );
}

/**
 * Returns the attributes that all panels have. The keyboard focus can go to a closed panel, and
 * `useScene` then scrolls to it.
 */
const props = (id: StageId, open: boolean) => ({
    className: `panel${open ? " is-open" : ""}`,
    "data-panel": id,
});

/** The panel for one shelf: the list of its projects. */
function Shelf({ id, list, open }: { id: StageId; list: Project[]; open: boolean }) {
    const active = useActive();
    const first = list[0].id;
    const shown = list.some((p) => p.id === active) ? active : first;

    // When the visitor arrives on a shelf, make a project active: the one that the visitor asked
    // for, or the first one.
    useEffect(() => {
        if (!open || isNarrow()) return;
        // If the keyboard focus is on a project, keep that project.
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
                                pointAt(p.id, (e.clientY - r.top) / r.height); // the names are one above the other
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

/** The contact panel: the jobs, the school and the links. */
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
