import type { Project } from "../../../data/projects";
import ProjectTarget from "../../ProjectTarget";

/** The guitar amplifier on the Builds shelf. It opens the Music project. */
export default function AmpHead({ project }: { project: Project }) {
    return (
        <ProjectTarget project={project} className="amp">
            <span className="rj45" data-jack="guitars" />
            <span className="grille-cloth" />
            <span className="knobs">
                {[0, 1, 2, 3, 4].map((i) => <span key={i} className="knob" />)}
                <i className="jewel" />
            </span>
        </ProjectTarget>
    );
}
