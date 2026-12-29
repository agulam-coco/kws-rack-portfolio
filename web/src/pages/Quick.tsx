import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { builds, nodes, type Project } from "../data/projects";
import { experience, person, stack } from "../data/site";
import { hasWriteup } from "../lib/writeups";
import { usePageFocus } from "../hooks/usePageFocus";

/**
 * The quick view, at `/quick`: all the information on one plain page.
 *
 * It is for recruiters and for visitors who have little time. It uses the same data as the rack,
 * so the two always agree.
 */
export default function Quick() {
    const page = useRef<HTMLElement>(null);
    usePageFocus(page);

    useEffect(() => {
        const before = document.title;
        document.title = `${person.name} | quick view`;
        window.scrollTo(0, 0);
        return () => { document.title = before; };
    }, []);

    return (
        <main ref={page} className="writeup quick" tabIndex={-1}>
            <nav className="wu-nav">
                <Link to="/">Back to the rack</Link>
            </nav>

            <header className="qv-head">
                <h1>{person.name}</h1>
                <p>CS and linguistics at Grinnell, class of 2028.</p>
                <p className="qv-links">
                    <a href={person.resume} target="_blank" rel="noopener noreferrer">Resume</a>
                    <a href={`mailto:${person.email}`}>{person.email}</a>
                    <a href={person.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
                    <a href={person.github} target="_blank" rel="noopener noreferrer">GitHub</a>
                </p>
            </header>

            <section>
                <h2>Experience</h2>
                <ul>
                    {experience.map((e) => (
                        <li key={e.org}>
                            <b>{e.org}</b>
                            <p>{e.role}, {e.when}</p>
                            <p>{e.did}</p>
                        </li>
                    ))}
                </ul>
            </section>

            <section>
                <h2>Projects</h2>
                <ul>{[...nodes, ...builds].map((p) => <Item key={p.id} p={p} />)}</ul>
            </section>

            <section>
                <h2>Skills</h2>
                <p>{stack.join(", ")}</p>
            </section>
        </main>
    );
}

/** One project in the list, with its links. */
function Item({ p }: { p: Project }) {
    const { github, live } = p.links ?? {};
    return (
        <li>
            <b>{p.name}</b>
            <p>{p.summary}</p>
            <p className="qv-links">
                {hasWriteup(p) && <Link to={`/projects/${p.id}`}>Write-up</Link>}
                {live && <a href={live} target="_blank" rel="noopener noreferrer">Live site</a>}
                {github && <a href={github} target="_blank" rel="noopener noreferrer">GitHub</a>}
            </p>
        </li>
    );
}
