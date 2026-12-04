import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import Rack from "../components/Rack";
import Room from "../components/Room";
import Loader from "../components/Loader";
import { useRackCamera } from "../hooks/useRackCamera";
import { useLenis } from "../hooks/useLenis";
import { preloadAll } from "../lib/preload";
import Hud from "../components/Hud";
import { cameraState } from "../lib/cameraState";
import { ROOM_SRC } from "../lib/intro";
import { RACK_SNAP } from "../data/rackSnap.generated";

export default function Home() {
    const scene = useRef<HTMLElement>(null);
    const [progress, setProgress] = useState(0);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        preloadAll(setProgress).then(() => setReady(true));
    }, []);

    // no pinch-zoom on the rack page (see phone.css)
    useEffect(() => {
        document.documentElement.classList.add("no-pinch");
        return () => document.documentElement.classList.remove("no-pinch");
    }, []);

    // keyboard users: tabbing to something on the rack moves the camera to
    // that shelf, the same way scrolling would
    useEffect(() => {
        const root = scene.current;
        const viewport = root?.querySelector<HTMLElement>(".viewport");
        if (!root || !viewport) return;
        const onFocus = (e: FocusEvent) => {
            const el = e.target as HTMLElement;
            if (!el.matches(":focus-visible")) return; // mouse clicks don't move the camera
            const stage = el.closest<HTMLElement>("[data-stage]")?.dataset.stage;
            if (stage) cameraState.goTo(stage, 0.6);
        };
        // backup for browsers without overflow: clip (Safari < 16)
        const unscroll = () => { viewport.scrollTop = 0; viewport.scrollLeft = 0; };
        root.addEventListener("focusin", onFocus);
        viewport.addEventListener("scroll", unscroll);
        return () => {
            root.removeEventListener("focusin", onFocus);
            viewport.removeEventListener("scroll", unscroll);
        };
    }, []);

    useLenis();
    useRackCamera(scene, ready);

    return (
        <>
            {/* first thing Tab reaches: skip the rack, read it all on one page */}
            <Link className="skip-link" to="/quick">Skip to the quick view</Link>
            <Loader progress={progress} done={ready} />
            <main ref={scene} className="scene">
                <div className="viewport">
                    <div className="camera">
                        <div className="tilt">
                            <Room layer="back" />
                            <Rack />
                            {ROOM_SRC.rackSnap && (
                                <img className="rack-snap" src={ROOM_SRC.rackSnap} alt="" aria-hidden
                                    style={{ left: RACK_SNAP.x, top: RACK_SNAP.y, width: RACK_SNAP.w, height: RACK_SNAP.h }} />
                            )}
                            <Room layer="front" />
                        </div>
                    </div>
                </div>
            </main>
            <Hud show={ready} />
            <div className="grain" aria-hidden />

        </>
    );
}
