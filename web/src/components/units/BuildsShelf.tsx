import { getProject } from "../../data/projects";
import AmpHead from "./builds/AmpHead";
import MixerUnit from "./builds/MixerUnit";
import PiUnit from "./builds/PiUnit";

export default function BuildsShelf() {
    return (
        <section className="unit plate builds" data-stage="builds">
            <AmpHead project={getProject("guitars")!} />
            <PiUnit project={getProject("server-rack")!} />
            <MixerUnit />
        </section>
    );
}
