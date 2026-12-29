import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import LightFader from "../components/LightFader";
import Loader from "../components/Loader";
import Panels from "../components/Panels";
import Rack from "../components/Rack";
import { person } from "../data/site";
import { useScene } from "../hooks/useScene";
import { booted, isBooted } from "../lib/boot";
import { cameraState, onStageChange } from "../lib/cameraState";
import { usePageFocus } from "../hooks/usePageFocus";

/**
 * The home page: the name in large letters, with the server rack through the middle.
 *
 * `useScene` moves the parts of this page. This component supplies the elements that the hook
 * measures.
 */
export default function Home() {
    const scene = useRef<HTMLElement>(null);
    const [home, setHome] = useState(cameraState.stage === 0);
    useEffect(() => onStageChange((i) => setHome(i === 0)), []);
    useScene(scene);
    usePageFocus(scene);
    // The boot screen covers the page. Until it goes away, keyboards and screen readers cannot
    // get to the content.
    const [booting, setBooting] = useState(!isBooted);
    useEffect(() => { booted.then(() => setBooting(false)); }, []);

    return (
        <main ref={scene} className="scene" tabIndex={-1}>
            <Loader />
            <Link className="skip-link" to="/quick">Skip to the quick view</Link>
            <div className="view" inert={booting}>
                <h1 className="sr-only">{person.name}</h1>
                <div className="intro">
                    <div className="cover">
                        {/* Two paths for each of the three rows. useScene draws the letters in them. */}
                        <svg className="wall" aria-hidden>
                            {Array.from({ length: 6 }, (_, i) => <path key={i} />)}
                        </svg>
                        <div className={`strip${home ? "" : " is-away"}`}>
                            <p>{person.bio}</p>
                            <p className="strip-links">
                                <a href={person.resume} target="_blank" rel="noopener noreferrer">Resume</a>
                                <a href={`mailto:${person.email}`}>Email</a>
                                <a href={person.github} target="_blank" rel="noopener noreferrer">GitHub</a>
                                <Link to="/quick">Quick view</Link>
                            </p>
                            <LightFader />
                        </div>
                    </div>
                    <div className="rack-box"><Rack /></div>
                </div>
                <Panels />
            </div>
        </main>
    );
}
