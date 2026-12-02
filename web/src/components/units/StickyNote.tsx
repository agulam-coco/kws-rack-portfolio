import { notes } from "../../data/site";

// A sticky note stuck on the rack. Uses the photo if there is one,
// otherwise draws a paper note from the text.
export default function StickyNote({ id }: { id: keyof typeof notes }) {
    const { text, img } = notes[id];
    if (img) return <img className={`note note-${id} is-photo`} src={img} alt={text.replace("\n", " ")} draggable={false} />;
    return (
        <p className={`note note-${id}`}>
            {text.split("\n").map((line) => <span key={line}>{line}</span>)}
        </p>
    );
}
