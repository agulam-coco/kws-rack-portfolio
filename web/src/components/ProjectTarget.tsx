import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import type { Project } from "../data/projects";
import { pointAt, setActive, stopPointing, useActive } from "../lib/active";
import { cameraState } from "../lib/cameraState";

/**
 * A device on the rack that is also a link.
 *
 * When the visitor points at it, its project becomes active. A click opens the write-up.
 */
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
            data-project={project.id}
            style={{ "--accent": project.color } as CSSProperties}
            aria-label={project.name}
            onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                const r = e.currentTarget.getBoundingClientRect();
                pointAt(project.id, (e.clientX - r.left) / r.width); // the drives are side by side
            }}
            // On the first screen, no project stays active after the mouse moves away.
            onPointerLeave={() => { stopPointing(); if (cameraState.stage === 0) setActive(null); }}
            onFocus={() => setActive(project.id)}
        >
            {children}
        </Link>
    );
}
