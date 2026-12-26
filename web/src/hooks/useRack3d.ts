import { useEffect, useRef } from "react";
import { booted } from "../lib/boot";

// Puts the 3D rack over the flat one once the site has opened. Its code is a
// separate download; without it, or without WebGL, the flat rack stays.
export function useRack3d() {
    const rack = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let alive = true;
        let stop = () => { };
        Promise.all([booted, import("../lib/rack3d"), document.fonts.ready])
            .then(([, m]) => { if (alive) stop = m.rack3d(rack.current!); })
            .catch(() => { /* the flat rack will do */ });
        return () => { alive = false; stop(); };
    }, []);
    return rack;
}
