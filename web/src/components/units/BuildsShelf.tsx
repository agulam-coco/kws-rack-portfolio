import { getProject } from "../../data/projects";
import AmpHead from "./builds/AmpHead";
import MixerUnit from "./builds/MixerUnit";
import PiUnit from "./builds/PiUnit";

/** The second shelf: the amplifier, the Raspberry Pi unit and the mixer. */
export default function BuildsShelf() {
    return (
        <section className="unit plate builds" data-stage="builds">
            <AmpHead project={getProject("guitars")!} />
            <PiUnit project={getProject("server-rack")!} />
            <MixerUnit />
        </section>
    );
}
