import { useEffect, useRef } from "react";
import { booted } from "../lib/boot";

/**
 * Puts the 3D rack behind the flat rack after the boot screen goes away.
 *
 * The 3D code is a separate download. If the download fails, or if the browser has no WebGL, the
 * flat rack stays.
 *
 * @returns The ref to attach to the rack element.
 */
export function useRack3d() {
    const rack = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let alive = true;
        // Until the 3D rack starts, there is nothing to stop.
        let stop = () => { };
        Promise.all([booted, import("../lib/rack3d"), document.fonts.ready])
            .then(([, m]) => { if (alive) stop = m.rack3d(rack.current!); })
            .catch(() => { /* the flat rack stays */ });
        return () => { alive = false; stop(); };
    }, []);
    return rack;
}
