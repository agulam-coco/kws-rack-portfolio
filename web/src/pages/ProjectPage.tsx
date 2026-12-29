import { useEffect, useRef, useState, type AnchorHTMLAttributes, type ComponentType, type CSSProperties } from "react";
import { Link, useParams } from "react-router";
import { getProject, projects } from "../data/projects";
import { person } from "../data/site";
import { loadWriteup } from "../lib/writeups";
import NotFound from "./NotFound";
import { usePageFocus } from "../hooks/usePageFocus";
import { reducedMotion } from "../lib/screen";

/**
 * A link in a write-up.
 *
 * A link to a different write-up uses the router, so the browser does not load the site again.
 * All other links are usual links.
 */
function A({ href = "", ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) {
    return href.startsWith("/projects/") ? <Link to={href} {...rest} /> : <a href={href} {...rest} />;
}

/** The elements that replace the default MDX elements. */
const components = { a: A };

/** A compiled `.mdx` file. */
type Mdx = ComponentType<{ components?: typeof components }>;

/**
 * The page for one project, at `/projects/:slug`.
 *
 * The header and the footer come from `data/projects.ts`. Thus each `.mdx` file contains only the
 * story.
 */
export default function ProjectPage() {
    const { slug = "" } = useParams();
    const project = getProject(slug);
    const load = loadWriteup(slug);
    const [Content, setContent] = useState<Mdx | null>(null);
    const page = useRef<HTMLElement>(null);
    usePageFocus(page);

    // If the visitor prefers less motion, the videos do not start automatically.
    useEffect(() => {
        if (!Content || !reducedMotion()) return;
        page.current?.querySelectorAll("video").forEach((v) => { v.autoplay = false; v.pause(); });
    }, [Content]);

    useEffect(() => {
        // Load the write-up. If the visitor opens a different project first, ignore the old
        // result.
        window.scrollTo(0, 0);
        setContent(null);
        if (!load) return;
        let alive = true;
        load().then((m) => { if (alive) setContent(() => m.default as Mdx); });
        return () => { alive = false; };
    }, [load]);

    useEffect(() => {
        if (!project) return;
        // Google runs JavaScript, so each project has its own title, description and canonical
        // address. The cleanup puts back the values of the home page.
        const desc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
        const canon = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        const before = { title: document.title, desc: desc?.content, canon: canon?.href };
        document.title = `${project.name} | ${person.name}`;
        if (desc) desc.content = project.summary;
        if (canon) canon.href = `https://jasonchigabatia.com/projects/${project.id}`;
        return () => {
            document.title = before.title;
            if (desc && before.desc) desc.content = before.desc;
            if (canon && before.canon) canon.href = before.canon;
        };
    }, [project]);

    if (!project) return <NotFound />;
    const { github, live } = project.links ?? {};
    const at = projects.indexOf(project);
    const prev = projects[(at - 1 + projects.length) % projects.length];
    const next = projects[(at + 1) % projects.length];

    return (
        <main ref={page} className="writeup" tabIndex={-1}>
            {/* The name of the project. It is larger than the page. */}
            <p className="wu-wall" aria-hidden style={{ "--letters": project.wall.length } as CSSProperties}>{project.wall}</p>

            <nav className="wu-nav">
                <Link to="/">Back to the rack</Link>
                {(live || github) && (
                    <span>
                        {live && <a href={live} target="_blank" rel="noopener noreferrer">Live site</a>}
                        {github && <a href={github} target="_blank" rel="noopener noreferrer">GitHub</a>}
                    </span>
                )}
            </nav>

            <header className="wu-head">
                <img src={person.photo} alt="" width={64} height={64} />
                <p>{person.name}</p>
                <h1>{project.name}</h1>
                <p>{project.date}</p>
            </header>

            <article className="wu-body">
                {load ? (Content ? <Content components={components} /> : null) : <p>I have not written this one up yet.</p>}
            </article>

            <footer className="wu-foot">
                <Link to={`/projects/${prev.id}`}><span>Previous</span>{prev.name}</Link>
                <Link to={`/projects/${next.id}`}><span>Next</span>{next.name}</Link>
            </footer>
        </main>
    );
}
