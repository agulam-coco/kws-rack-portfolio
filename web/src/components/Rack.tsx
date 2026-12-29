import SwitchUnit from "./units/SwitchUnit";
import VentStrip from "./units/VentStrip";
import NodeShelf from "./units/NodeShelf";
import BuildsShelf from "./units/BuildsShelf";
import BottomPanel from "./units/BottomPanel";
import RackHandle from "./units/RackHandle";
import Cables from "./Cables";
import { useRack3d } from "../hooks/useRack3d";

/** The server rack, from top to bottom. `useRack3d` draws the 3D rack behind these flat parts. */
export default function Rack() {
    const rack = useRack3d();
    return (
        <div ref={rack} className="rack">
            <span className="rack-back" />
            <span className="rail l" /><span className="rail r" />
            <RackHandle side="l" />
            <RackHandle side="r" />

            <SwitchUnit />
            <VentStrip />
            <NodeShelf />
            <BuildsShelf />
            <BottomPanel />
            <Cables />
        </div>
    );
}
