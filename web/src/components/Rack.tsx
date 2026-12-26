import SwitchUnit from "./units/SwitchUnit";
import VentStrip from "./units/VentStrip";
import NodeShelf from "./units/NodeShelf";
import BuildsShelf from "./units/BuildsShelf";
import BottomPanel from "./units/BottomPanel";
import RackHandle from "./units/RackHandle";
import Cables from "./Cables";

export default function Rack() {
    return (
        <div className="rack">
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
