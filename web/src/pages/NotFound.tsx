import { useRef } from "react";
import { Link } from "react-router";
import { usePageFocus } from "../hooks/usePageFocus";

/** The page for an unknown address. */
export default function NotFound() {
    const page = useRef<HTMLElement>(null);
    usePageFocus(page);
    return (
        <main ref={page} className="lost" tabIndex={-1}>
            <h1>Nothing on this shelf</h1>
            <Link to="/">Back to the rack</Link>
        </main>
    );
}
