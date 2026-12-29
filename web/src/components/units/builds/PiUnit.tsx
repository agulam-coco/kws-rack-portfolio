import type { Project } from "../../../data/projects";
import ProjectTarget from "../../ProjectTarget";

/** The Raspberry Pi unit on the Builds shelf. It opens the Server Rack project. */
export default function PiUnit({ project }: { project: Project }) {
    return (
        <ProjectTarget project={project} className="pi">
            <span className="rj45" data-jack="server-rack" />
            <span className="pi-face">
                <span className="pi-vents" />
                <span className="oled" />
                <span className="pi-leds">
                    <i className="led" />
                    <i className="led act" />
                </span>
            </span>
        </ProjectTarget>
    );
}
