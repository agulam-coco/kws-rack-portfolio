import { useEffect } from "react";
import { Link } from "react-router";
import { builds, nodes, type Project } from "../data/projects";
import { experience, now, person, stack, stages } from "../data/site";
import { hasWriteup } from "../lib/writeups";

// /quick: everything on the rack as one plain page, for recruiters and anyone
// who'd rather skim. Built from the same data as the rack, so it never goes
// out of date.
export default function Quick() {
    useEffect(() => {
        const before = document.title;
        document.title = `${person.name} | quick view`;
        return () => { document.title = before; };
    }, []);

    return (
        <main className="writeup quick">
            <div className="wu-sheet">
                <Link className="wu-back" to="/">← see the rack</Link>

                <header className="wu-head">
                    <h1>{person.name}</h1>
                    <p className="wu-summary">{stages[0].body}</p>
                    <p className="qv-links">
                        {person.resume && (
                            <a className="qv-resume" href={person.resume} target="_blank" rel="noopener noreferrer">resume (pdf) ↗</a>
                        )}
                        <a href={`mailto:${person.email}`}>{person.email}</a>
                        <a href={person.linkedin} target="_blank" rel="noopener noreferrer">linkedin ↗</a>
                        <a href={person.github} target="_blank" rel="noopener noreferrer">github ↗</a>
                    </p>
                </header>

                <section className="qv-section">
                    <h2>Experience</h2>
                    <ul className="qv-list">
                        {experience.map((e) => (
                            <li key={e.org}>
                                <p className="qv-row"><b>{e.org}</b><span>{e.when}</span></p>
                                <p className="qv-sub">{e.role}</p>
                                <p>{e.did}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="qv-section">
                    <h2>Projects</h2>
                    <ul className="qv-list">
                        {nodes.map((p) => <ProjectItem key={p.id} p={p} />)}
                    </ul>
                </section>

                <section className="qv-section">
                    <h2>{stages.find((s) => s.id === "builds")!.title}</h2>
                    <ul className="qv-list">
                        {builds.map((p) => <ProjectItem key={p.id} p={p} />)}
                    </ul>
                </section>

                <section className="qv-section">
                    <h2>Skills</h2>
                    <p>{stack.join(", ")}</p>
                </section>

                <section className="qv-section">
                    <h2>Right now</h2>
                    <ul className="qv-now">
                        {now.map((r) => (
                            <li key={r.key}><span>{r.key}</span> {r.values.join(", ")}</li>
                        ))}
                    </ul>
                </section>
            </div>
        </main>
    );
}

function ProjectItem({ p }: { p: Project }) {
    const { github, live } = p.links ?? {};
    return (
        <li>
            <p className="qv-row"><b>{p.name}</b>{p.event && <span>{p.event}</span>}</p>
            <p>{p.summary}</p>
            <p className="qv-meta">
                <span>{p.tags.join(", ")}</span>
                {hasWriteup(p) && <Link to={`/projects/${p.id}`}>write-up →</Link>}
                {live && <a href={live} target="_blank" rel="noopener noreferrer">live ↗</a>}
                {github && <a href={github} target="_blank" rel="noopener noreferrer">github ↗</a>}
            </p>
        </li>
    );
}
