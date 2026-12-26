import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { builds, nodes, type Project } from "../data/projects";
import { experience, looking, person, school, stages, type StageId } from "../data/site";
import Token from "./Token";
import { pointAt, setActive, stopPointing, useActive } from "../lib/active";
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

// only the open panel can be tabbed into (phones show them all)
const props = (id: StageId, open: boolean) => ({
    className: `panel${open ? " is-open" : ""}`,
    "data-panel": id,
});

function Shelf({ id, list, open }: { id: StageId; list: Project[]; open: boolean }) {
    const active = useActive();
    const first = list[0].id;
    const shown = list.some((p) => p.id === active) ? active : first;

    // arriving on a shelf picks its first project
    useEffect(() => { if (open && !isNarrow()) setActive(first); }, [open, first]);

    return (
        <section {...props(id, open)} aria-label={id === "projects" ? "Projects" : "Builds"}>
            <ul className="names" style={{ "--n": list.length } as CSSProperties}>
                {list.map((p) => (
                    <li key={p.id} className={p.id === shown ? "is-shown" : undefined}>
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
                                <span className="about">
                                    <span>{p.summary} {p.more} <u>Read the write-up</u></span>
                                    <span className="tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</span>
                                </span>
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
                        <span>{e.role}, {e.when.toLowerCase()}</span>
                        <span>{e.did}</span>
                    </li>
                ))}
                <li>
                    <b>{school.name}</b>
                    <span>{school.line}</span>
                    <span>{school.more}</span>
                </li>
            </ul>
            <a className="contact-token" href={`mailto:${person.email}`} aria-label={`Email ${person.email}`}>
                <Token id="contact" shown={open} />
            </a>
            <p className="looking">{looking}</p>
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
