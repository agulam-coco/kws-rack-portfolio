import type { Project } from "../../data/projects";
import ProjectTarget from "../ProjectTarget";

/** A drive on the first shelf. It opens its project. */
export default function ServerNode({ project }: { project: Project }) {
    return (
        <ProjectTarget project={project} className="node">
            <span className="rj45" data-jack={project.id} />

            {/* top half: a mesh with the name of the project */}
            <span className="node-top">
                <span className="node-name">{project.name}</span>
            </span>

            {/* the band in the color of the project */}
            <span className="node-band" />

            {/* bottom half: the USB ports, the audio jacks and the power button */}
            <span className="node-bottom">
                <span className="usb" />
                <span className="usb" />
                <span className="audio" />
                <span className="audio" />
                <span className="power"><i className="led" /></span>
            </span>
        </ProjectTarget>
    );
}
