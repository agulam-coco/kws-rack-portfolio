import { Link } from "react-router";

export default function NotFound() {
    return (
        <main className="lost">
            <h1>Nothing on this shelf</h1>
            <Link to="/">Back to the rack</Link>
        </main>
    );
}
