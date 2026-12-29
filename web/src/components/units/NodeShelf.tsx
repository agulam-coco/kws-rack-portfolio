import { nodes } from "../../data/projects";
import ServerNode from "./ServerNode";

/** The first shelf: one drive for each project in `nodes`. */
export default function NodeShelf() {
    return (
        <section className="unit plate perf" data-stage="projects">
            <div className="bay">
                {nodes.map((p) => <ServerNode key={p.id} project={p} />)}
            </div>
        </section>
    );
}
