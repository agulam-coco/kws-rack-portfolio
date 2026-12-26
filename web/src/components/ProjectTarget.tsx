import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import type { Project } from "../data/projects";
import { setActive, useActive } from "../lib/active";
import { cameraState } from "../lib/cameraState";

// A piece of hardware that is also a link. Pointing at it lights up the
// project's name beside the rack, and clicking opens the write-up.
export default function ProjectTarget({ project, className, children }: {
    project: Project;
    className: string;
    children: ReactNode;
}) {
    const active = useActive() === project.id;
    return (
        <Link
            to={`/projects/${project.id}`}
            className={`${className} project-target${active ? " is-active" : ""}`}
            style={{ "--accent": project.color } as CSSProperties}
            aria-label={project.name}
            onPointerEnter={() => setActive(project.id)}
            onPointerLeave={() => { if (cameraState.stage === 0) setActive(null); }}
            onFocus={() => setActive(project.id)}
        >
            {children}
        </Link>
    );
}
