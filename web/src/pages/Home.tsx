import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import Panels from "../components/Panels";
import Rack from "../components/Rack";
import { person } from "../data/site";
import { useScene } from "../hooks/useScene";
import { cameraState, onStageChange } from "../lib/cameraState";
import { nextLight } from "../lib/lights";

export default function Home() {
    const scene = useRef<HTMLElement>(null);
    const [home, setHome] = useState(cameraState.stage === 0);
    useEffect(() => onStageChange((i) => setHome(i === 0)), []);
    useScene(scene);

    return (
        <main ref={scene} className="scene">
            <Link className="skip-link" to="/quick">Skip to the quick view</Link>
            <div className="view">
                <h1 className="sr-only">{person.name}</h1>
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
                        <button onClick={nextLight}>Lights</button>
                    </p>
                </div>
                <div className="rack-box"><Rack /></div>
                <Panels />
            </div>
        </main>
    );
}
